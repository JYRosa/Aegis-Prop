/** 백엔드 Role enum ↔ 프론트 표시 라벨 */
export const ROLE_OPTIONS = [
  { value: "TENANT", label: "임차인", desc: "매물 탐색·계약" },
  { value: "LANDLORD", label: "집주인", desc: "매물 등록·관리" },
  { value: "BROKER", label: "공인중개사", desc: "중개 서비스" },
];

const ROLE_LABEL_MAP = Object.fromEntries(
  ROLE_OPTIONS.map((role) => [role.value, role.label]),
);

export function getRoleLabel(role) {
  return ROLE_LABEL_MAP[role] ?? role;
}

export function formatDate(isoString) {
  if (!isoString) return "-";
  return new Date(isoString).toLocaleDateString("ko-KR");
}
