const DEFAULT_AFTER_AUTH = "/";
const AUTH_PATHS = new Set(["/login", "/signup"]);

/** 오픈 리다이렉트를 막기 위해 앱 내부 경로만 허용 */
export function getSafeNextPath(raw, fallback = DEFAULT_AFTER_AUTH) {
  if (typeof raw !== "string") return fallback;

  const path = raw.trim();
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("://")) {
    return fallback;
  }

  const pathname = path.split("?")[0];
  if (AUTH_PATHS.has(pathname)) return fallback;

  return path;
}

export function loginPath(next) {
  const safe = getSafeNextPath(next, "");
  if (!safe || safe === "/") return "/login";
  return `/login?next=${encodeURIComponent(safe)}`;
}

export function withNextQuery(path, next) {
  const safe = getSafeNextPath(next, "");
  if (!safe || safe === "/") return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}next=${encodeURIComponent(safe)}`;
}
