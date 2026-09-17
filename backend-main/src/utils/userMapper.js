/** API 응답용 — 민감 필드 제외 사용자 객체 */
export function sanitizeUser(user) {
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    nickname: user.nickname,
  };
}
