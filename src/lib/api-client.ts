export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");

  let data: Record<string, unknown> | null = null;
  if (isJson) {
    try {
      data = (await response.json()) as Record<string, unknown>;
    } catch {
      if (response.ok) {
        throw new ApiError(
          "Server returned malformed JSON. The operation may not have completed.",
          response.status,
          "INVALID_RESPONSE"
        );
      }
      data = null;
    }
  } else if (response.ok) {
    throw new ApiError(
      "Server returned an unexpected non-JSON response. Please check your session and server logs.",
      response.status,
      "INVALID_RESPONSE"
    );
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      typeof window !== "undefined" &&
      !url.startsWith("/api/auth/login") &&
      !url.startsWith("/api/auth/me") &&
      window.location.pathname !== "/login" &&
      window.location.pathname !== "/setup"
    ) {
      window.location.assign(
        `/login?next=${encodeURIComponent(window.location.pathname)}`
      );
    }
    const errMsg =
      typeof data?.error === "string"
        ? data.error
        : `Request failed (${response.status})`;
    const errCode = typeof data?.code === "string" ? data.code : undefined;
    throw new ApiError(errMsg, response.status, errCode);
  }

  return (data ?? {}) as T;
}
