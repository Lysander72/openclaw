import { StatusCodes } from "http-status-codes";
import type { RetryInfo, RetryOptions } from "./retry.js";
import { retryAsync } from "./retry.js";

export class HTTPError extends Error {
  readonly status: number;

  private constructor(message: string, status: number) {
    super(message);
    this.name = "HTTPError";
    this.status = status;
  }

  private static async createMessage(label: string, res: Response): Promise<string> {
    const text = await res
      .text()
      .then((v) => `: ${v}`)
      .catch(() => "");
    return `${label}: HTTP ${res.status} ${res.statusText}${text}`;
  }

  static async fromResponse(label: string, res: Response): Promise<HTTPError> {
    const message = await HTTPError.createMessage(label, res);
    return new HTTPError(message, res.status);
  }
}

export type RetryLogger = (msg: string) => void;

type ResponseValidator = (res: Response) => Promise<Response>;

export type RetryHttpOptions = RetryOptions & {
  label: string;
  initialUrl?: string;
  logger?: RetryLogger;
  onResponse?: ResponseValidator;
};

// HTTP status codes that are safe to retry
const RETRYABLE_STATUS_CODES = new Set([
  StatusCodes.TOO_MANY_REQUESTS, // 429
  StatusCodes.INTERNAL_SERVER_ERROR, // 500
  StatusCodes.BAD_GATEWAY, // 502
  StatusCodes.SERVICE_UNAVAILABLE, // 503
  StatusCodes.GATEWAY_TIMEOUT, // 504
  522, // Connection timed out (Cloudflare)
  524, // A timeout occurred (Cloudflare)
]);

// Network error codes that indicate transient failures
const RETRYABLE_NETWORK_ERROR_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "ECONNREFUSED",
  "EADDRINUSE",
  "EADDRNOTAVAIL",
  "ENETUNREACH",
  "ENOTCONN",
]);

function hasRetryableErrorCode(err: unknown, codeProp: string, codes: Set<unknown>): boolean {
  if (typeof err === "object" && err !== null && codeProp in err) {
    const code = (err as Record<string, unknown>)[codeProp];
    return codes.has(code);
  }
  return false;
}

function isRetryableNetworkError(err: unknown): boolean {
  return hasRetryableErrorCode(err, "code", RETRYABLE_NETWORK_ERROR_CODES);
}

function isRetryableHttpStatusError(err: unknown): boolean {
  return hasRetryableErrorCode(err, "status", RETRYABLE_STATUS_CODES);
}

export function isHttpRetryable(err: unknown): boolean {
  if (err instanceof TypeError) {
    return true;
  }
  if (isRetryableNetworkError(err)) {
    return true;
  }
  if (isRetryableHttpStatusError(err)) {
    return true;
  }
  return false;
}

export async function retryHttpAsync<T>(
  fn: () => Promise<Response>,
  options: RetryHttpOptions,
): Promise<Response> {
  const {
    logger = console.warn,
    onResponse: validate = onResponse(options),
    ...retryOptions
  } = options;
  return await retryAsync(() => fn().then(validate), {
    ...retryOptions,
    shouldRetry: (err) => isHttpRetryable(err),
    onRetry: (info) => onRetry(logger, info),
  });
}

export function onRetry(logger: RetryLogger, info: RetryInfo) {
  const errMsg = info.err instanceof Error ? info.err.message : String(info.err);
  const labelPart = info.label ? `[${info.label}] ` : "";
  logger(`${labelPart}Retry ${info.attempt}/${info.maxAttempts} failed: ${errMsg}`);
}

function onResponse(options: RetryHttpOptions): ResponseValidator {
  const { label } = options;
  return async (res: Response) => {
    if (!res.ok) {
      throw await HTTPError.fromResponse(label, res);
    }
    return res;
  };
}
