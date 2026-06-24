import { apiRequest } from "./client.js";

export function getMe(token) {
  return apiRequest("/users/me", { token });
}

export function addRoles(token, roles) {
  return apiRequest("/users/me/roles", {
    method: "PATCH",
    token,
    body: { roles },
  });
}
