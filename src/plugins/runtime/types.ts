import type { PluginRuntimeChannel } from "./types-channel.js";
import type {
  PluginRuntimeCore,
  PluginRuntimeSubagent,
  RuntimeLogger,
  SubagentDeleteSessionParams,
  SubagentGetSessionMessagesParams,
  SubagentGetSessionMessagesResult,
  SubagentGetSessionParams,
  SubagentGetSessionResult,
  SubagentRunParams,
  SubagentRunResult,
  SubagentWaitParams,
  SubagentWaitResult,
} from "./types-core.js";

export type {
  PluginRuntimeSubagent,
  RuntimeLogger,
  SubagentDeleteSessionParams,
  SubagentGetSessionMessagesParams,
  SubagentGetSessionMessagesResult,
  SubagentGetSessionParams,
  SubagentGetSessionResult,
  SubagentRunParams,
  SubagentRunResult,
  SubagentWaitParams,
  SubagentWaitResult,
};

export type PluginRuntime = PluginRuntimeCore & {
  channel: PluginRuntimeChannel;
};
