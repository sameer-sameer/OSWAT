// Canonical OSWAT error categories, mapped to user-facing copy.
import { ZodError } from "zod";
import { AuthError } from "./auth";
import { RateLimitError } from "./rate-limit";
import { CsrfError } from "./csrf";

export type OswatErrorCode =
  | "api_unreachable"
  | "invalid_api_key"
  | "rate_limited"
  | "no_results"
  | "provider_unavailable"
  | "backend_timeout"
  | "invalid_schema"
  | "unauthorized"
  | "internal";

export interface OswatError {
  code: OswatErrorCode;
  message: string;       // user-facing
  source?: string;       // upstream provider name
  status?: number;       // HTTP status from upstream / our route
  detail?: string;       // verbatim upstream error for analyst use
}

export const ERROR_COPY: Record<OswatErrorCode, string> = {
  api_unreachable:      "API unreachable",
  invalid_api_key:      "Invalid API key",
  rate_limited:         "Rate limit exceeded",
  no_results:           "No results found",
  provider_unavailable: "Provider unavailable",
  backend_timeout:      "Backend timeout",
  invalid_schema:       "Invalid response schema",
  unauthorized:         "Authentication required",
  internal:             "Internal error",
};

export function classifyError(e: any): OswatError {
  if (e instanceof ZodError) {
    return {
      code: "invalid_schema",
      message: "Request failed validation",
      status: 400,
      detail: JSON.stringify(e.flatten()),
    };
  }
  if (e instanceof RateLimitError) {
    return { code: "rate_limited", message: e.message, status: 429, detail: String(e.retryAfterSec) };
  }
  if (e instanceof AuthError) {
    return { code: "unauthorized", message: e.message, status: e.status, detail: e.message };
  }
  if (e instanceof CsrfError) {
    return { code: "unauthorized", message: e.message, status: 403, detail: e.message };
  }
  const status: number | undefined = e?.status ?? e?.response?.status;
  const msg = e?.message || String(e);
  if (status === 401 || status === 403 || /unauthor|forbidden|invalid.*key/i.test(msg)) {
    return { code: "invalid_api_key", message: ERROR_COPY.invalid_api_key, status, detail: msg };
  }
  if (status === 429 || /rate.?limit|quota/i.test(msg)) {
    return { code: "rate_limited", message: ERROR_COPY.rate_limited, status, detail: msg };
  }
  if (status === 404) {
    return { code: "no_results", message: ERROR_COPY.no_results, status, detail: msg };
  }
  if (status && status >= 500) {
    return { code: "provider_unavailable", message: ERROR_COPY.provider_unavailable, status, detail: msg };
  }
  if (/abort|timeout|timed out/i.test(msg)) {
    return { code: "backend_timeout", message: ERROR_COPY.backend_timeout, detail: msg };
  }
  if (/fetch|network|ENOTFOUND|ECONNREFUSED|EAI_AGAIN/i.test(msg)) {
    return { code: "api_unreachable", message: ERROR_COPY.api_unreachable, detail: msg };
  }
  return { code: "internal", message: ERROR_COPY.internal, status, detail: msg };
}
