import { apiRequest } from "./client.js";

export function getMe(token) {
  return apiRequest("/users/me", { token });
}
