import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/asyncHandler.js";
import { requireString } from "../utils/validators.js";

const ALLOWED_EVENTS = new Set([
  "PAGE_VIEW",
  "ANALYSIS_START",
  "ANALYSIS_SUCCESS",
  "ANALYSIS_ERROR",
]);
const ALLOWED_SOURCES = new Set(["judge"]);
const MAX_SESSION_ID_LENGTH = 64;
const MAX_PATH_LENGTH = 256;
const MAX_SOURCE_LENGTH = 32;

function optionalString(value, fieldName, maxLength) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new AppError(`${fieldName}은(는) 문자열이어야 합니다.`, 400);
  }

  const normalized = value.trim();
  if (!normalized) return null;
  if (normalized.length > maxLength) {
    throw new AppError(`${fieldName}이(가) 너무 깁니다.`, 400);
  }
  return normalized;
}

export async function recordAnalyticsEvent(body) {
  const sessionId = requireString(body?.sessionId, "sessionId");
  const event = requireString(body?.event, "event").toUpperCase();
  const path = optionalString(body?.path, "path", MAX_PATH_LENGTH);
  const source = optionalString(body?.source, "source", MAX_SOURCE_LENGTH);

  if (sessionId.length > MAX_SESSION_ID_LENGTH) {
    throw new AppError("sessionId가 너무 깁니다.", 400);
  }
  if (!/^[A-Za-z0-9-]+$/.test(sessionId)) {
    throw new AppError("sessionId 형식이 올바르지 않습니다.", 400);
  }
  if (!ALLOWED_EVENTS.has(event)) {
    throw new AppError("허용되지 않은 analytics event입니다.", 400);
  }
  if (path && (!path.startsWith("/") || path.includes("?") || path.includes("#"))) {
    throw new AppError("path는 query string이 없는 내부 경로여야 합니다.", 400);
  }
  if (source && !ALLOWED_SOURCES.has(source)) {
    throw new AppError("허용되지 않은 source입니다.", 400);
  }

  await prisma.visitLog.create({
    data: {
      sessionId,
      event,
      path,
      source,
    },
    select: { id: true },
  });
}
