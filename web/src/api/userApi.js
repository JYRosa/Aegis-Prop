import { apiRequest } from "./client.js";

export function getMe(token) {
  return apiRequest("/users/me", { token });
}

export function updateMe(token, nickname) {
  return apiRequest("/users/me", {
    method: "PATCH",
    token,
    body: { nickname },
  });
}

export function deleteMe(token) {
  return apiRequest("/users/me", {
    method: "DELETE",
    token,
  });
}

export function getMyPosts(token, { page = 1, limit = 5 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  return apiRequest(`/users/me/posts?${params}`, { token });
}
export function getMyAnalyses(token, { page = 1, limit = 5 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  return apiRequest(`/users/me/analyses?${params}`, { token });
}

export function getMyAnalysis(token, analysisId) {
  return apiRequest(`/users/me/analyses/${encodeURIComponent(analysisId)}`, {
    token,
  });
}