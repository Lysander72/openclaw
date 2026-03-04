import {
  createReplyPrefixContext,
  type ClawdbotConfig,
  type RuntimeEnv,
  type ReplyPayload,
} from "openclaw/plugin-sdk";
import { resolveDingtalkAccount } from "./accounts.js";
import { getDingtalkRuntime } from "./runtime.js";
import { sendMessageDingtalk } from "./send.js";

export type CreateDingtalkReplyDispatcherParams = {
  cfg: ClawdbotConfig;
  agentId: string;
  runtime: RuntimeEnv;
  conversationId: string;
  sessionWebhook?: string;
  accountId?: string;
};

export function createDingtalkReplyDispatcher(params: CreateDingtalkReplyDispatcherParams) {
  const core = getDingtalkRuntime();
  const { cfg, agentId, conversationId, sessionWebhook, accountId } = params;

  const account = resolveDingtalkAccount({ cfg, accountId });

  const prefixContext = createReplyPrefixContext({
    cfg,
    agentId,
  });

  const textChunkLimit = core.channel.text.resolveTextChunkLimit(cfg, "dingtalk", accountId, {
    fallbackLimit: 4000,
  });
  const chunkMode = core.channel.text.resolveChunkMode(cfg, "dingtalk");
  const tableMode = core.channel.text.resolveMarkdownTableMode({ cfg, channel: "dingtalk" });

  const { dispatcher, replyOptions, markDispatchIdle } =
    core.channel.reply.createReplyDispatcherWithTyping({
      responsePrefix: prefixContext.responsePrefix,
      responsePrefixContextProvider: prefixContext.responsePrefixContextProvider,
      humanDelay: core.channel.reply.resolveHumanDelayConfig(cfg, agentId),
      deliver: async (payload: ReplyPayload) => {
        const text = payload.text ?? "";
        if (!text.trim()) {
          params.runtime.log?.(`dingtalk[${account.accountId}] deliver: empty text, skipping`);
          return;
        }

        const converted = core.channel.text.convertMarkdownTables(text, tableMode);
        const chunks = core.channel.text.chunkTextWithMode(converted, textChunkLimit, chunkMode);

        params.runtime.log?.(
          `dingtalk[${account.accountId}] deliver: sending ${chunks.length} chunks`,
        );

        for (const chunk of chunks) {
          const dingtalkCfg = account.config ?? (cfg.channels?.dingtalk as Record<string, unknown>);
          await sendMessageDingtalk({
            cfg: dingtalkCfg as import("./types.js").DingtalkConfig,
            to: conversationId,
            text: chunk,
            chatType: sessionWebhook ? "direct" : "group",
          });
        }
      },
      onError: (err: unknown, info: { kind: string }) => {
        params.runtime.error?.(
          `dingtalk[${account.accountId}] ${info.kind} reply failed: ${String(err)}`,
        );
      },
    });

  return {
    dispatcher,
    replyOptions: {
      ...replyOptions,
      onModelSelected: prefixContext.onModelSelected,
    },
    markDispatchIdle,
  };
}
