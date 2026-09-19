import { apiRequest } from "./client.js";

export function sendAnalyticsEvent(payload) {
  return apiRequest("/analytics/events", {
    method: "POST",
    body: payload,
  });
}
