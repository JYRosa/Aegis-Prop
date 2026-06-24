import { apiRequest } from "./client.js";

export function signup(data) {
  return apiRequest("/auth/signup", {
    method: "POST",
    body: data,
  });
}

export function login(data) {
  return apiRequest("/auth/login", {
    method: "POST",
    body: data,
  });
}
