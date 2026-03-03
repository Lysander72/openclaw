import type { ClawdbotConfig } from "openclaw/plugin-sdk";
import { DEFAULT_ACCOUNT_ID, normalizeAccountId } from "openclaw/plugin-sdk";
import type { DingTalkConfig, DingTalkAccountConfig, ResolvedDingTalkAccount } from "./types.js";

/**
 * List all configured account IDs from the accounts field.
 */
function listConfiguredAccountIds(cfg: ClawdbotConfig): string[] {
  const accounts = (cfg.channels?.dingtalk as DingTalkConfig)?.accounts;
  if (!accounts || typeof accounts !== "object") {
    return [];
  }
  return Object.keys(accounts).filter(Boolean);
}

/**
 * List all DingTalk account IDs.
 * If no accounts are configured, returns [DEFAULT_ACCOUNT_ID] for backward compatibility.
 */
export function listDingTalkAccountIds(cfg: ClawdbotConfig): string[] {
  const ids = listConfiguredAccountIds(cfg);
  if (ids.length === 0) {
    return [DEFAULT_ACCOUNT_ID];
  }
  return [...ids].toSorted((a, b) => a.localeCompare(b));
}

/**
 * Resolve the default account ID.
 */
export function resolveDefaultDingTalkAccountId(cfg: ClawdbotConfig): string {
  const ids = listDingTalkAccountIds(cfg);
  if (ids.includes(DEFAULT_ACCOUNT_ID)) {
    return DEFAULT_ACCOUNT_ID;
  }
  return ids[0] ?? DEFAULT_ACCOUNT_ID;
}

/**
 * Get the raw account-specific config.
 */
function resolveAccountConfig(
  cfg: ClawdbotConfig,
  accountId: string,
): DingTalkAccountConfig | undefined {
  const accounts = (cfg.channels?.dingtalk as DingTalkConfig)?.accounts;
  if (!accounts || typeof accounts !== "object") {
    return undefined;
  }
  return accounts[accountId];
}

/**
 * Merge top-level config with account-specific config.
 * Account-specific fields override top-level fields.
 */
function mergeDingTalkAccountConfig(cfg: ClawdbotConfig, accountId: string): DingTalkConfig {
  const dingtalkCfg = cfg.channels?.dingtalk as DingTalkConfig | undefined;
  const { accounts: _ignored, ...base } = dingtalkCfg ?? {};
  const account = resolveAccountConfig(cfg, accountId) ?? {};
  return { ...base, ...account } as DingTalkConfig;
}

/**
 * Resolve DingTalk credentials from a config.
 */
export function resolveDingTalkCredentials(cfg?: DingTalkConfig): {
  clientId: string;
  clientSecret: string;
} | null {
  const clientId = cfg?.clientId?.trim();
  const clientSecret = cfg?.clientSecret?.trim();
  if (!clientId || !clientSecret) {
    return null;
  }
  return { clientId, clientSecret };
}

/**
 * Resolve a complete DingTalk account with merged config.
 */
export function resolveDingTalkAccount(params: {
  cfg: ClawdbotConfig;
  accountId?: string | null;
}): ResolvedDingTalkAccount {
  const accountId = normalizeAccountId(params.accountId);
  const dingtalkCfg = params.cfg.channels?.dingtalk as DingTalkConfig | undefined;

  const baseEnabled = dingtalkCfg?.enabled !== false;
  const merged = mergeDingTalkAccountConfig(params.cfg, accountId);
  const accountEnabled = merged.enabled !== false;
  const enabled = baseEnabled && accountEnabled;
  const creds = resolveDingTalkCredentials(merged);

  return {
    accountId,
    enabled,
    configured: Boolean(creds),
    name: (merged as DingTalkAccountConfig).name?.trim() || undefined,
    clientId: creds?.clientId,
    clientSecret: creds?.clientSecret,
    config: merged,
  };
}

/**
 * List all enabled and configured accounts.
 */
export function listEnabledDingTalkAccounts(cfg: ClawdbotConfig): ResolvedDingTalkAccount[] {
  return listDingTalkAccountIds(cfg)
    .map((accountId) => resolveDingTalkAccount({ cfg, accountId }))
    .filter((account) => account.enabled && account.configured);
}
