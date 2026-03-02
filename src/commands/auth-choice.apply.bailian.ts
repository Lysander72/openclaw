import { normalizeApiKeyInput, validateApiKeyInput } from "./auth-choice.api-key.js";
import {
  ensureApiKeyFromOptionEnvOrPrompt,
  normalizeSecretInputModeInput,
} from "./auth-choice.apply-helpers.js";
import type { ApplyAuthChoiceParams, ApplyAuthChoiceResult } from "./auth-choice.apply.js";
import { applyPrimaryModel } from "./model-picker.js";
import { applyAuthProfileConfig, setBailianApiKey, BAILIAN_DEFAULT_MODEL_REF } from "./onboard-auth.js";

/** Default model for Bailian auth onboarding. */
export const BAILIAN_DEFAULT_MODEL = BAILIAN_DEFAULT_MODEL_REF;

export async function applyAuthChoiceBailian(
  params: ApplyAuthChoiceParams,
): Promise<ApplyAuthChoiceResult | null> {
  if (params.authChoice !== "bailian-api-key") {
    return null;
  }

  const requestedSecretInputMode = normalizeSecretInputModeInput(params.opts?.secretInputMode);
  await ensureApiKeyFromOptionEnvOrPrompt({
    token: params.opts?.bailianApiKey,
    tokenProvider: "bailian",
    secretInputMode: requestedSecretInputMode,
    config: params.config,
    expectedProviders: ["bailian"],
    provider: "bailian",
    envLabel: "DASHSCOPE_API_KEY",
    promptMessage: "Enter Alibaba Cloud Bailian (DashScope) API key",
    normalize: normalizeApiKeyInput,
    validate: validateApiKeyInput,
    prompter: params.prompter,
    setCredential: async (apiKey, mode) =>
      setBailianApiKey(apiKey, params.agentDir, { secretInputMode: mode }),
  });
  const configWithAuth = applyAuthProfileConfig(params.config, {
    profileId: "bailian:default",
    provider: "bailian",
    mode: "api_key",
  });
  const configWithModel = applyPrimaryModel(configWithAuth, BAILIAN_DEFAULT_MODEL);
  return {
    config: configWithModel,
    agentModelOverride: BAILIAN_DEFAULT_MODEL,
  };
}
