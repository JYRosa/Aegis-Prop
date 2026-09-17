import { apiRequest, ApiError } from "./client.js";

const API_BASE = import.meta.env.VITE_API_BASE || "/api/v1";

export function fetchPosts({ page = 1, limit = 10 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  return apiRequest(`/posts?${params}`);
}

export function fetchPost(id) {
  return apiRequest(`/posts/${id}`);
}

export function incrementPostView(id) {
  return apiRequest(`/posts/${id}/views`, { method: "POST" });
}

async function sendPostForm(path, method, token, { title, content, files, keepImages }) {
  const formData = new FormData();
  formData.append("title", title);
  formData.append("content", content);
  formData.append("keepImages", JSON.stringify(keepImages ?? []));
  (files ?? []).forEach((file) => formData.append("images", file));

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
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

export function createPost(token, data) {
  return sendPostForm("/posts", "POST", token, data);
}

export function updatePost(token, id, data) {
  return sendPostForm(`/posts/${id}`, "PUT", token, data);
}

export function createComment(token, postId, content, parentId) {
  return apiRequest(`/posts/${postId}/comments`, {
    method: "POST",
    token,
    body: parentId ? { content, parentId } : { content },
  });
}

export function deletePost(token, id) {
  return apiRequest(`/posts/${id}`, {
    method: "DELETE",
    token,
  });
}
