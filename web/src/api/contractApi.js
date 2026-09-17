import { apiRequest, ApiError } from "./client.js";

const API_BASE = import.meta.env.VITE_API_BASE || "/api/v1";

/**
 * 계약서 이미지를 backend-main으로 올려 분석한다.
 * 추출된 특약은 서버가 PostgreSQL에 저장한다.
 */
export async function analyzeContract(token, files) {
  const formData = new FormData();
  files.forEach((file) => formData.append("files", file));

  const res = await fetch(`${API_BASE}/contracts/analyze`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });

  const payload = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(
      payload.message || payload.detail || `분석 실패 (${res.status})`,
      res.status,
    );
  }

  return payload;
}

export function fetchMySpecialTerms(token, { page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  return apiRequest(`/contracts/special-terms?${params}`, { token });
}
