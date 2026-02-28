import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { getAcpSessionManager } from "../../acp/control-plane/manager.js";
import { clearBootstrapSnapshot } from "../../agents/bootstrap-cache.js";
import { stopSubagentsForRequester } from "../../auto-reply/reply/abort.js";
import { clearSessionQueues } from "../../auto-reply/reply/queue.js";
import { loadConfig } from "../../config/config.js";
import {
  snapshotSessionOrigin,
  resolveMainSessionKey,
  type SessionEntry,
  updateSessionStore,
} from "../../config/sessions.js";
import { unbindThreadBindingsBySessionKey } from "../../discord/monitor/thread-bindings.js";
import { logVerbose } from "../../globals.js";
import { createInternalHookEvent, triggerInternalHook } from "../../hooks/internal-hooks.js";
import { isSubagentSessionKey, parseAgentSessionKey } from "../../routing/session-key.js";
import {
  ErrorCodes,
  errorShape,
  validateSessionsCompactParams,
  validateSessionsDeleteParams,
  validateSessionsListParams,
  validateSessionsPatchParams,
  validateSessionsPreviewParams,
  validateSessionsResetParams,
  validateSessionsResolveParams,
} from "../protocol/index.js";
import {
  archiveFileOnDisk,
  archiveSessionTranscriptsForSession,
  listSessionsFromStore,
  loadCombinedSessionStoreForGateway,
  loadSessionEntry,
  readSessionPreviewItemsFromTranscript,
} from "../session-utils.js";
import { applySessionsPatchToStore } from "../sessions-patch.js";
import type { GatewayClient, GatewayRequestHandlers, RespondFn } from "./types.js";
import { assertValidParams } from "./validation.js";

function requireSessionKey(key: unknown, respond: RespondFn): string | null {
  const raw =
    typeof key === "string"
      ? key
      : typeof key === "number"
        ? String(key)
        : typeof key === "bigint"
          ? String(key)
          : null;
  if (!raw) {
    respond(false, undefined, errorShape(ErrorCodes.INVALID_REQUEST, "key is required"));
    return null;
  }
  return raw;
}

async function closeAcpRuntimeForSession(params: {
  cfg: ReturnType<typeof loadConfig>;
  sessionKey: string;
  entry: SessionEntry | undefined;
  reason: "session-reset" | "session-delete";
}): Promise<ReturnType<typeof errorShape> | undefined> {
  const acpManager = getAcpSessionManager();
  if (!acpManager) {
    return undefined;
  }
  const acpSessionId = params.entry?.acpSessionId;
  if (!acpSessionId) {
    return undefined;
  }
  try {
    await acpManager.closeSession({
      sessionId: acpSessionId,
      reason: params.reason,
    });
    logVerbose?.(`Closed ACP session ${acpSessionId} (${params.reason})`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return errorShape(ErrorCodes.UNAVAILABLE, `Failed to close ACP session: ${message}`);
  }
  return undefined;
}

function requireSessionKeyAndRespond(key: unknown, respond: RespondFn): string | null {
  const resolved = requireSessionKey(key, respond);
  if (!resolved) {
    return null;
  }
  return resolved;
}

export const sessionsHandlers: GatewayRequestHandlers = {
  "sessions.list": async ({ params, respond }) => {
    if (!assertValidParams(params, validateSessionsListParams, "sessions.list", respond)) {
      return;
    }
    const p = params;
    const store = loadCombinedSessionStoreForGateway(p.includeGlobal);
    const entries = listSessionsFromStore(store, p);

    const limit = typeof p.limit === "number" && p.limit > 0 ? p.limit : undefined;
    const trimmed = limit ? entries.slice(0, limit) : entries;

    const asEntry = (entry: { key: string; entry?: SessionEntry }) => ({
      key: entry.key,
      canonicalKey: entry.entry?.canonicalKey,
      agentId: entry.entry?.agentId,
      sessionId: entry.entry?.sessionId,
      label: entry.entry?.label,
      lastChannel: entry.entry?.lastChannel,
      lastTo: entry.entry?.lastTo,
      lastAccountId: entry.entry?.lastAccountId,
      model: entry.entry?.model,
      modelProvider: entry.entry?.modelProvider,
    });

    respond(true, { sessions: trimmed.map(asEntry) }, undefined);
  },

  "sessions.resolve": async ({ params, respond }) => {
    if (!assertValidParams(params, validateSessionsResolveParams, "sessions.resolve", respond)) {
      return;
    }
    const p = params;
    const key = requireSessionKeyAndRespond(p.key, respond);
    if (!key) {
      return;
    }
    const { target } = resolveGatewaySessionStoreTargetFromKey(key);
    respond(true, { key: target.canonicalKey ?? key }, undefined);
  },

  "sessions.reset": async ({ params, respond, client, isWebchatConnect }) => {
    if (!assertValidParams(params, validateSessionsResetParams, "sessions.reset", respond)) {
      return;
    }
    const p = params;
    const key = requireSessionKeyAndRespond(p.key, respond);
    if (!key) {
      return;
    }
    if (rejectWebchatSessionMutation({ action: "reset", client, isWebchatConnect, respond })) {
      return;
    }

    const { cfg, target, storePath } = resolveGatewaySessionTargetFromKey(key);
    const { entry, legacyKey, canonicalKey } = loadSessionEntry(key);
    const commandReason = p.reason === "new" ? "new" : "reset";
    const hookEvent = createInternalHookEvent(
      "command",
      commandReason,
      target.canonicalKey ?? key,
      {
        sessionEntry: entry,
        previousSessionEntry: entry,
        commandSource: "gateway:sessions.reset",
        cfg,
      },
    );
    await triggerInternalHook(hookEvent);
    const sessionId = entry?.sessionId;
    const cleanupError = await ensureSessionRuntimeCleanup({ cfg, key, target, sessionId });
    if (cleanupError) {
      respond(false, undefined, cleanupError);
      return;
    }
    const acpCleanupError = await closeAcpRuntimeForSession({
      cfg,
      sessionKey: legacyKey ?? canonicalKey ?? target.canonicalKey ?? key,
      entry,
      reason: "session-reset",
    });
    if (acpCleanupError) {
      respond(false, undefined, acpCleanupError);
      return;
    }
    let oldSessionId: string | undefined;
    let oldSessionFile: string | undefined;
    const next = await updateSessionStore(storePath, (store) => {
      const target = resolveGatewaySessionStoreTargetFromKey({ cfg, key, store });
      const entry = store[target.primaryKey];
      oldSessionId = entry?.sessionId;
      oldSessionFile = entry?.sessionFile;
      const now = Date.now();
      const nextEntry: SessionEntry = {
        sessionId: randomUUID(),
        updatedAt: now,
        systemSent: false,
        abortedLastRun: false,
        thinkingLevel: entry?.thinkingLevel,
        verboseLevel: entry?.verboseLevel,
        reasoningLevel: entry?.reasoningLevel,
        responseUsage: entry?.responseUsage,
        model: entry?.model,
        modelProvider: entry?.modelProvider,
        contextTokens: entry?.contextTokens,
        sendPolicy: entry?.sendPolicy,
        label: entry?.label,
        origin: snapshotSessionOrigin(entry),
        lastChannel: entry?.lastChannel,
        lastTo: entry?.lastTo,
        skillsSnapshot: entry?.skillsSnapshot,
        // Reset token counts to 0 on session reset (#1523)
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        totalTokensFresh: true,
      };
      store[target.primaryKey] = nextEntry;
      return nextEntry;
    });
    // Archive old transcript so it doesn't accumulate on disk (#14869).
    archiveSessionTranscriptsForSession({
      sessionId: oldSessionId,
      storePath,
      sessionFile: oldSessionFile,
      agentId: target.agentId,
      reason: "reset",
    });
    respond(true, { ok: true, key: target.canonicalKey, entry: next }, undefined);
  },

  "sessions.delete": async ({ params, respond, client, isWebchatConnect }) => {
    if (!assertValidParams(params, validateSessionsDeleteParams, "sessions.delete", respond)) {
      return;
    }
    const p = params;
    const key = requireSessionKeyAndRespond(p.key, respond);
    if (!key) {
      return;
    }
    if (rejectWebchatSessionMutation({ action: "delete", client, isWebchatConnect, respond })) {
      return;
    }

    const { cfg, target, storePath } = resolveGatewaySessionTargetFromKey(key);
    const mainKey = resolveMainSessionKey(cfg);
    if (target.canonicalKey === mainKey) {
      respond(
        false,
        undefined,
        errorShape(ErrorCodes.INVALID_REQUEST, `Cannot delete the main session (${mainKey}).`),
      );
      return;
    }

    const deleteTranscript = typeof p.deleteTranscript === "boolean" ? p.deleteTranscript : true;

    const { entry, legacyKey, canonicalKey } = loadSessionEntry(key);
    const sessionId = entry?.sessionId;
    const existed = Boolean(entry);
    const cleanupError = await ensureSessionRuntimeCleanup({ cfg, key, target, sessionId });
    if (cleanupError) {
      respond(false, undefined, cleanupError);
      return;
    }
    const acpCleanupError = await closeAcpRuntimeForSession({
      cfg,
      sessionKey: legacyKey ?? canonicalKey ?? target.canonicalKey ?? key,
      entry,
      reason: "session-delete",
    });
    if (acpCleanupError) {
      respond(false, undefined, acpCleanupError);
      return;
    }
    const deleted = await updateSessionStore(storePath, (store) => {
      const target = resolveGatewaySessionStoreTargetFromKey({ cfg, key, store });
      if (store[target.primaryKey]) {
        delete store[target.primaryKey];
        return true;
      }
      return false;
    });

    const archived =
      deleted && deleteTranscript
        ? archiveSessionTranscriptsForSession({
            sessionId,
            storePath,
            sessionFile: entry?.sessionFile,
            agentId: target.agentId,
            reason: "deleted",
          })
        : [];

    if (deleted) {
      const emitLifecycleHooks = p.emitLifecycleHooks !== false;
      // Unbind thread bindings for deleted sessions
      unbindThreadBindingsBySessionKey({
        targetSessionKey: target.canonicalKey ?? key,
        targetKind: isSubagentSessionKey(target.canonicalKey ?? key) ? "subagent" : "main",
        reason: "session-delete",
        sendFarewell: emitLifecycleHooks,
      });
      // Clear bootstrap cache for deleted agent sessions
      const agentId = parseAgentSessionKey(target.canonicalKey ?? key)?.agentId;
      if (agentId) {
        clearBootstrapSnapshot(agentId);
      }
    }

    respond(true, { ok: true, deleted, archived, existed }, undefined);
  },

  "sessions.patch": async ({ params, respond }) => {
    if (!assertValidParams(params, validateSessionsPatchParams, "sessions.patch", respond)) {
      return;
    }
    const p = params;
    const key = requireSessionKeyAndRespond(p.key, respond);
    if (!key) {
      return;
    }
    const { target, storePath } = resolveGatewaySessionStoreTargetFromKey(key);
    const result = await applySessionsPatchToStore({ storePath, key, patch: p.patch });
    if ("error" in result) {
      respond(false, undefined, errorShape(ErrorCodes.INVALID_REQUEST, result.error));
      return;
    }
    respond(true, { ok: true, key: target.canonicalKey ?? key }, undefined);
  },

  "sessions.preview": async ({ params, respond }) => {
    if (!assertValidParams(params, validateSessionsPreviewParams, "sessions.preview", respond)) {
      return;
    }
    const p = params;
    const key = requireSessionKeyAndRespond(p.key, respond);
    if (!key) {
      return;
    }
    const { storePath } = resolveGatewaySessionStoreTargetFromKey(key);
    const { entry } = loadSessionEntry(key);
    if (!entry?.sessionId) {
      respond(false, undefined, errorShape(ErrorCodes.NOT_FOUND, `Session not found: ${key}`));
      return;
    }

    const items = readSessionPreviewItemsFromTranscript({
      sessionId: entry.sessionId,
      storePath,
      sessionFile: entry.sessionFile,
    });

    respond(true, { items }, undefined);
  },

  "sessions.compact": async ({ params, respond }) => {
    if (!assertValidParams(params, validateSessionsCompactParams, "sessions.compact", respond)) {
      return;
    }
    const p = params;
    const key = requireSessionKeyAndRespond(p.key, respond);
    if (!key) {
      return;
    }
    const { cfg, target, storePath } = resolveGatewaySessionTargetFromKey(key);
    const { entry } = loadSessionEntry(key);
    if (!entry?.sessionId) {
      respond(false, undefined, errorShape(ErrorCodes.NOT_FOUND, `Session not found: ${key}`));
      return;
    }

    const maxLines = typeof p.maxLines === "number" && p.maxLines > 0 ? p.maxLines : 500;
    const filePath = resolveSessionTranscriptCandidates(
      key,
      storePath,
      entry?.sessionFile,
      target.agentId,
    ).find((candidate) => fs.existsSync(candidate));
    if (!filePath) {
      respond(
        true,
        {
          ok: true,
          key: target.canonicalKey,
          compacted: false,
          reason: "no transcript",
        },
        undefined,
      );
      return;
    }

    const raw = fs.readFileSync(filePath, "utf-8");
    const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length <= maxLines) {
      respond(
        true,
        {
          ok: true,
          key: target.canonicalKey,
          compacted: false,
          kept: lines.length,
        },
        undefined,
      );
      return;
    }

    const archived = archiveFileOnDisk(filePath, "bak");
    const keptLines = lines.slice(-maxLines);
    fs.writeFileSync(filePath, `${keptLines.join("\n")}\n`, "utf-8");

    await updateSessionStore(storePath, (store) => {
      const target = resolveGatewaySessionStoreTargetFromKey({ cfg, key, store });
      const entryToUpdate = store[target.primaryKey];
      if (!entryToUpdate) {
        return;
      }
      delete entryToUpdate.inputTokens;
      delete entryToUpdate.outputTokens;
      delete entryToUpdate.totalTokens;
      delete entryToUpdate.totalTokensFresh;
    });

    respond(
      true,
      {
        ok: true,
        key: target.canonicalKey,
        compacted: true,
        kept: keptLines.length,
        archived,
      },
      undefined,
    );
  },
};

function rejectWebchatSessionMutation(params: {
  action: "reset" | "delete";
  client: GatewayClient | undefined;
  isWebchatConnect: boolean | undefined;
  respond: RespondFn;
}): boolean {
  const { action, client, isWebchatConnect, respond } = params;
  if (!isWebchatConnect) {
    return false;
  }
  const isWebchat = client?.connect?.client?.mode === "webchat";
  if (!isWebchat) {
    return false;
  }
  respond(
    false,
    undefined,
    errorShape(
      ErrorCodes.FORBIDDEN,
      `Cannot ${action} sessions from a webchat client that doesn't own the session.`,
    ),
  );
  return true;
}

async function ensureSessionRuntimeCleanup(params: {
  cfg: ReturnType<typeof loadConfig>;
  key: string;
  target: ReturnType<typeof resolveGatewaySessionStoreTargetFromKey>["target"];
  sessionId: string | undefined;
}): Promise<ReturnType<typeof errorShape> | undefined> {
  const queueKeys = new Set<string>();
  if (params.sessionId) {
    queueKeys.add(params.sessionId);
  }
  clearSessionQueues([...queueKeys]);
  stopSubagentsForRequester({ cfg: params.cfg, requesterSessionKey: params.target.canonicalKey });
  if (!params.sessionId) {
    return undefined;
  }
  return undefined;
}

function resolveGatewaySessionTargetFromKey(key: string) {
  const { target, storePath } = resolveGatewaySessionStoreTargetFromKey(key);
  return { cfg: loadConfig(), target, storePath };
}

function resolveGatewaySessionStoreTargetFromKey(
  keyOrParams:
    | string
    | { cfg: ReturnType<typeof loadConfig>; key: string; store: Record<string, SessionEntry> },
): { target: { primaryKey: string; canonicalKey?: string; agentId?: string }; storePath: string } {
  if (typeof keyOrParams === "string") {
    const { target, storePath } = resolveGatewaySessionStoreTargetFromKey(keyOrParams);
    return { target, storePath };
  }
  const { key, store } = keyOrParams;
  const result = resolveGatewaySessionStoreTargetFromKey(key);
  const primaryKey =
    Object.keys(store).find((k) => k === key || k === result.target.canonicalKey) ?? key;
  return {
    target: { ...result.target, primaryKey },
    storePath: result.storePath,
  };
}

function resolveSessionTranscriptCandidates(
  key: string,
  storePath: string,
  sessionFile: string | undefined,
  agentId: string | undefined,
): string[] {
  const candidates: string[] = [];
  const baseDir = storePath.replace(/\/sessions\.json$/, "");
  if (sessionFile) {
    candidates.push(`${baseDir}/${sessionFile}`);
  }
  if (agentId) {
    candidates.push(`${baseDir}/${agentId}/${key}.jsonl`);
    candidates.push(`${baseDir}/${key}.jsonl`);
  }
  return candidates;
}
