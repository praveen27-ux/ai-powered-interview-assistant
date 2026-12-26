// Centralized API client holding Bearer tokens strictly in JS memory (never localStorage/sessionStorage)

let accessTokenMem: string | null = null;
let refreshTokenMem: string | null = null;
let onAuthFailureCallback: (() => void) | null = null;

export function setAuthTokens(access: string | null, refresh: string | null): void {
  accessTokenMem = access;
  refreshTokenMem = refresh;
}

export function getAccessToken(): string | null {
  return accessTokenMem;
}

export function getRefreshToken(): string | null {
  return refreshTokenMem;
}

export function registerAuthFailureHandler(cb: () => void): void {
  onAuthFailureCallback = cb;
}

export class ApiError extends Error {
  status: number;
  correlationId?: string;
  constructor(message: string, status: number, correlationId?: string) {
    super(message);
    this.status = status;
    this.correlationId = correlationId;
  }
}

async function tryRefreshAccessToken(): Promise<boolean> {
  if (!refreshTokenMem) return false;
  try {
    const res = await fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: refreshTokenMem }),
    });
    if (!res.ok) {
      setAuthTokens(null, null);
      return false;
    }
    const data = (await res.json()) as { accessToken: string; refreshToken: string };
    setAuthTokens(data.accessToken, data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    formData?: FormData;
    skipAuth?: boolean;
  } = {}
): Promise<T> {
  const execute = async (): Promise<Response> => {
    const headers: Record<string, string> = {};
    if (!options.formData && options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (!options.skipAuth && accessTokenMem) {
      headers.Authorization = `Bearer ${accessTokenMem}`;
    }

    return fetch(path, {
      method: options.method ?? 'GET',
      headers,
      body: options.formData
        ? options.formData
        : options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
    });
  };

  let res = await execute();

  // Automatic silent refresh on 401 when refresh token exists
  if (res.status === 401 && !options.skipAuth && refreshTokenMem) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      res = await execute();
    } else if (onAuthFailureCallback) {
      onAuthFailureCallback();
    }
  }

  const correlationId = res.headers.get('X-Correlation-ID') ?? undefined;
  const text = await res.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = { error: text };
    }
  }

  if (!res.ok) {
    throw new ApiError(
      String(json.error || `Request failed (${res.status})`),
      res.status,
      correlationId
    );
  }

  return json as T;
}
