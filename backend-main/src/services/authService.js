import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/asyncHandler.js";
import { hashPassword, comparePassword } from "../utils/password.js";
import { signToken } from "../utils/jwt.js";
import { sanitizeUser } from "../utils/userMapper.js";
import { requireString, requireEmail } from "../utils/validators.js";

const MIN_PASSWORD_LENGTH = 8;

function issueSession(user) {
  const token = signToken({
    userId: user.id,
    email: user.email,
  });

  return {
    token,
    user: sanitizeUser(user),
  };
}

/**
 * 회원가입
 * - 이메일 필수·고유
 * - 비밀번호 bcrypt 해시
 * - JWT 발급 (가입 직후 자동 로그인)
 */
export async function signupUser(body) {
  const name = requireString(body.name, "이름");
  const nickname = requireString(body.nickname, "닉네임");
  const email = requireEmail(body.email);
  const password = requireString(body.password, "비밀번호");

  if (nickname.length < 2 || nickname.length > 20) {
    throw new AppError("닉네임은 2자 이상 20자 이하여야 합니다.", 400);
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      `비밀번호는 최소 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.`,
      400,
    );
  }

  const existingEmail = await prisma.user.findUnique({ where: { email } });

  if (existingEmail) {
    throw new AppError("이미 사용 중인 이메일입니다.", 409);
  }

  const existingNickname = await prisma.user.findFirst({
    where: { nickname: { equals: nickname, mode: "insensitive" } },
  });

  if (existingNickname) {
    throw new AppError("이미 사용 중인 닉네임입니다.", 409);
  }

  const hashedPassword = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      name,
      nickname,
    },
  });

  return issueSession(user);
}

/**
 * 로그인
 * - 이메일 + 비밀번호 검증
 * - JWT 발급
 */
export async function loginUser(body) {
  const email = requireEmail(body.email);
  const password = requireString(body.password, "비밀번호");

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    throw new AppError("이메일 또는 비밀번호가 올바르지 않습니다.", 401);
  }

  const isMatch = await comparePassword(password, user.password);

  if (!isMatch) {
    throw new AppError("이메일 또는 비밀번호가 올바르지 않습니다.", 401);
  }

  return issueSession(user);
}
