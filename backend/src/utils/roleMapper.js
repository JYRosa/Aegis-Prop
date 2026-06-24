import { Role } from "@prisma/client";
import { AppError } from "./asyncHandler.js";

/**
 * 프론트엔드·API 다양한 역할 표기를 Prisma Role enum으로 정규화합니다.
 * - customer / tenant  → TENANT
 * - landlord           → LANDLORD
 * - realtor / broker   → BROKER
 */
const ROLE_ALIAS_MAP = {
  TENANT: Role.TENANT,
  CUSTOMER: Role.TENANT,

  LANDLORD: Role.LANDLORD,

  BROKER: Role.BROKER,
  REALTOR: Role.BROKER,
};

function normalizeSingleRole(raw) {
  if (!raw || typeof raw !== "string") return null;

  const key = raw.trim().toUpperCase();
  const mapped = ROLE_ALIAS_MAP[key];

  if (mapped) return mapped;

  // 소문자 프론트 키 대응
  const lower = raw.trim().toLowerCase();
  if (lower === "customer" || lower === "tenant") return Role.TENANT;
  if (lower === "landlord") return Role.LANDLORD;
  if (lower === "realtor" || lower === "broker") return Role.BROKER;

  return null;
}

/**
 * 역할 배열 파싱 + 중복 제거
 * @param {unknown} rawRoles
 * @returns {Role[]}
 */
export function parseRoles(rawRoles) {
  if (!Array.isArray(rawRoles) || rawRoles.length === 0) {
    throw new AppError("최소 1개 이상의 역할(roles)을 선택해야 합니다.", 400);
  }

  const parsed = rawRoles
    .map(normalizeSingleRole)
    .filter((role) => role !== null);

  if (parsed.length === 0) {
    throw new AppError(
      "유효하지 않은 역할입니다. TENANT, LANDLORD, BROKER 중에서 선택하세요.",
      400,
    );
  }

  return [...new Set(parsed)];
}

/** API 응답용 — 민감 필드 제외 사용자 객체 */
export function sanitizeUser(user) {
  if (!user) return null;

  const { password, ...safe } = user;
  return safe;
}
