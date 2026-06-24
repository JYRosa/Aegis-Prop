const API_BASE = import.meta.env.VITE_API_BASE || "/api/v1";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/**
 * 공통 fetch 래퍼
 * - JSON 직렬화/역직렬화
 * - Bearer 토큰 자동 첨부
 * - 백엔드 envelope 파싱
 */
export async function apiRequest(path, options = {}) {
  const { token, body, headers, ...rest } = options;

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(
      payload.message || `요청 실패 (${res.status})`,
      res.status,
    );
  }

  return payload;
}
