import { AppError } from "../utils/asyncHandler.js";

/**
 * 페이징 쿼리 파라미터 정규화
 * @param {import('express').Request} req
 * @param {{ defaultLimit?: number, maxLimit?: number }} options
 */
export function parsePagination(req, options = {}) {
  const defaultLimit = options.defaultLimit ?? 10;
  const maxLimit = options.maxLimit ?? 50;

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(
    maxLimit,
    Math.max(1, Number.parseInt(req.query.limit, 10) || defaultLimit),
  );
  const skip = (page - 1) * limit;

  return { page, limit, skip };
}

/** 문자열 필수값 검증 */
export function requireString(value, fieldName) {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(`${fieldName}은(는) 필수 입력 항목입니다.`, 400);
  }
  return value.trim();
}

/** 이메일 형식 간단 검증 (선택 입력이지만 입력 시 형식 확인) */
export function validateEmailOptional(email) {
  if (email == null || email === "") return null;

  const trimmed = String(email).trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(trimmed)) {
    throw new AppError("올바른 이메일 형식이 아닙니다.", 400);
  }

  return trimmed;
}
