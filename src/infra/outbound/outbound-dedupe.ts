import { normalizeTextForComparison } from "../../agents/pi-embedded-helpers/messaging-dedupe.js";
import { createDedupeCache } from "../dedupe.js";

const OUTBOUND_DEDUPE_TTL_MS = 30_000;
const OUTBOUND_DEDUPE_MAX_SIZE = 500;

const dedupeCache = createDedupeCache({
  ttlMs: OUTBOUND_DEDUPE_TTL_MS,
  maxSize: OUTBOUND_DEDUPE_MAX_SIZE,
});

export type OutboundDedupeKeyParams = {
  channel: string;
  to: string;
  accountId?: string;
  threadId?: string | number | null;
  payload: {
    text?: string;
    mediaUrl?: string;
    mediaUrls?: string[];
    audioAsVoice?: boolean;
    replyToId?: string;
    channelData?: Record<string, unknown>;
  };
};

/**
 * Build a deduplication key for an outbound payload.
 *
 * Returns null when the payload is empty (nothing to deduplicate).
 * The key includes channel, recipient, thread, normalized text,
 * sorted media URLs, and replyToId. `audioAsVoice` is intentionally
 * excluded so that voice/audio variants of the same content are
 * caught as duplicates (aligned with PR #30478 reasoning).
 */
export function buildOutboundDedupeKey(params: OutboundDedupeKeyParams): string | null {
  const { channel, to, accountId, threadId, payload } = params;
  const rawText = payload.text ?? "";
  const mediaUrls = payload.mediaUrls ?? (payload.mediaUrl ? [payload.mediaUrl] : []);
  const hasChannelData = Boolean(
    payload.channelData && Object.keys(payload.channelData).length > 0,
  );

  // Nothing to deduplicate for empty payloads.
  if (!rawText.trim() && mediaUrls.length === 0 && !hasChannelData) {
    return null;
  }

  const normalizedText = rawText ? normalizeTextForComparison(rawText) : "";
  const sortedMediaUrls = mediaUrls.toSorted().join(",");
  const replyTo = payload.replyToId ?? "";
  const thread = threadId != null ? String(threadId) : "";
  const account = accountId ?? "";

  return `out|${channel}|${account}|${to}|${thread}|${normalizedText}|${sortedMediaUrls}|${replyTo}`;
}

/**
 * Check whether an identical outbound payload was recently delivered.
 * Peek only — does not register the key.
 */
export function isOutboundDuplicate(params: OutboundDedupeKeyParams, now?: number): boolean {
  const key = buildOutboundDedupeKey(params);
  if (!key) {
    return false;
  }
  return dedupeCache.peek(key, now);
}

/**
 * Register a successfully delivered outbound payload in the dedup cache.
 * Should be called only after successful delivery so that failed sends
 * can be retried.
 */
export function registerOutboundDelivered(params: OutboundDedupeKeyParams, now?: number): void {
  const key = buildOutboundDedupeKey(params);
  if (!key) {
    return;
  }
  // `check()` registers the key and returns false (not a duplicate) on first call.
  dedupeCache.check(key, now);
}

/** Reset the dedup cache. Intended for tests only. */
export function resetOutboundDedupe(): void {
  dedupeCache.clear();
}
