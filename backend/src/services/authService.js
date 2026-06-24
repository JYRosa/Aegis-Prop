import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/asyncHandler.js";
import { hashPassword, comparePassword } from "../utils/password.js";
import { signToken } from "../utils/jwt.js";
import { parseRoles, sanitizeUser } from "../utils/roleMapper.js";
import {
  requireString,
  validateEmailOptional,
} from "../utils/validators.js";

const MIN_PASSWORD_LENGTH = 8;

/**
 * 회원가입 비즈니스 로직
 * - 역할 배열 정규화
 * - 비밀번호 bcrypt 해시
 * - JWT 발급 (가입 직후 자동 로그인)
 */
export async function signupUser(body) {
  const name = requireString(body.name, "이름");
  const password = requireString(body.password, "비밀번호");
  const email = validateEmailOptional(body.email);
  const phone = body.phone?.trim() || null;
  const birthDate = body.birthDate?.trim() || null;
  const ciDi = body.ciDi?.trim() || body.ci_di?.trim() || null;
  const roles = parseRoles(body.roles);

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      `비밀번호는 최소 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.`,
      400,
    );
  }

  const hashedPassword = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      name,
      phone,
      birthDate,
      roles,
      ciDi,
    },
  });

  const token = signToken({
    userId: user.id,
    email: user.email,
    roles: user.roles,
  });

  return {
    token,
    user: sanitizeUser(user),
  };
}

/**
 * 로그인 비즈니스 로직
 * - 이메일(또는 ID) + 비밀번호 검증
 * - JWT 발급
 */
export async function loginUser(body) {
  const identifier = requireString(
    body.email ?? body.id ?? body.loginId,
    "이메일 또는 ID",
  );
  const password = requireString(body.password, "비밀번호");

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: identifier }, { id: identifier }],
    },
  });

  if (!user) {
    throw new AppError("이메일(또는 ID) 또는 비밀번호가 올바르지 않습니다.", 401);
  }

  const isMatch = await comparePassword(password, user.password);

  if (!isMatch) {
    throw new AppError("이메일(또는 ID) 또는 비밀번호가 올바르지 않습니다.", 401);
  }

  const token = signToken({
    userId: user.id,
    email: user.email,
    roles: user.roles,
  });

  return {
    token,
    user: sanitizeUser(user),
  };
}
