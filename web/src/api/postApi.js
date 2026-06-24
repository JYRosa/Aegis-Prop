import { apiRequest } from "./client.js";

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

export function createPost(token, data) {
  return apiRequest("/posts", {
    method: "POST",
    token,
    body: data,
  });
}

export function createComment(token, postId, content) {
  return apiRequest(`/posts/${postId}/comments`, {
    method: "POST",
    token,
    body: { content },
  });
}

export function deletePost(token, id) {
  return apiRequest(`/posts/${id}`, {
    method: "DELETE",
    token,
  });
}
