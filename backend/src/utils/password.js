import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;

/** 평문 비밀번호를 bcrypt 해시로 변환 */
export async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

/** 로그인 시 평문과 해시 비교 */
export async function comparePassword(plainPassword, hashedPassword) {
  return bcrypt.compare(plainPassword, hashedPassword);
}
