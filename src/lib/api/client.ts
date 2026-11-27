export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: Record<string, string[]>;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string[]>;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
  }
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: ApiErrorPayload;
}

/**
 * Typed fetch wrapper for ReturnDesk REST endpoints.
 * Surfaces server-provided error codes, messages, and field validation details.
 */
export async function apiFetch<T>(
  input: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  let parsed: ApiEnvelope<T> | null = null;
  try {
    parsed = (await response.json()) as ApiEnvelope<T>;
  } catch {
    throw new ApiClientError(response.status, {
      code: "UNEXPECTED_RESPONSE",
      message: `Server returned an unreadable response (HTTP ${response.status}).`,
    });
  }

  if (!response.ok || !parsed.success || parsed.data === undefined) {
    throw new ApiClientError(
      response.status,
      parsed.error ?? {
        code: "REQUEST_FAILED",
        message: `Request failed with HTTP ${response.status}.`,
      }
    );
  }

  return parsed.data;
}
