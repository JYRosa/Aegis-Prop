import { sendAnalyticsEvent } from "../api/analyticsApi.js";

const SESSION_ID_KEY = "aegis_session_id";
const SOURCE_KEY = "aegis_visit_source";
const ALLOWED_SOURCES = new Set(["judge"]);

let memorySessionId = null;
let memorySource = null;
let lastPageViewKey = null;

function createSessionId() {
  if (typeof window.crypto?.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  if (typeof window.crypto?.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) =>
      byte.toString(16).padStart(2, "0"),
    );
    return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
  }

  return `session-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function getAnalyticsSession(search = window.location.search) {
  try {
    let sessionId = window.sessionStorage.getItem(SESSION_ID_KEY);
    const isNewSession = !sessionId;

    if (!sessionId) {
      sessionId = createSessionId();
      window.sessionStorage.setItem(SESSION_ID_KEY, sessionId);
    }

    if (isNewSession) {
      const ref = new URLSearchParams(search).get("ref");
      if (ref && ALLOWED_SOURCES.has(ref)) {
        window.sessionStorage.setItem(SOURCE_KEY, ref);
      }
    }

    const source = window.sessionStorage.getItem(SOURCE_KEY);
    return {
      sessionId,
      source: source && ALLOWED_SOURCES.has(source) ? source : null,
    };
  } catch {
    memorySessionId ||= createSessionId();
    if (!memorySource) {
      const ref = new URLSearchParams(search).get("ref");
      memorySource = ref && ALLOWED_SOURCES.has(ref) ? ref : null;
    }
    return { sessionId: memorySessionId, source: memorySource };
  }
}

function dispatchEvent(event, path, search) {
  const { sessionId, source } = getAnalyticsSession(search);
  void sendAnalyticsEvent({
    sessionId,
    event,
    path,
    source,
  }).catch(() => {});
}

export function trackPageView(path, search = window.location.search) {
  try {
    const { sessionId } = getAnalyticsSession(search);
    const pageViewKey = `${sessionId}:${path}`;
    if (lastPageViewKey === pageViewKey) return;

    lastPageViewKey = pageViewKey;
    dispatchEvent("PAGE_VIEW", path, search);
  } catch {
    // Analytics must never interrupt navigation or rendering.
  }
}

export function trackAnalyticsEvent(
  event,
  path = window.location.pathname,
  search = window.location.search,
) {
  try {
    dispatchEvent(event, path, search);
  } catch {
    // Analytics must never interrupt the contract analysis flow.
  }
}
