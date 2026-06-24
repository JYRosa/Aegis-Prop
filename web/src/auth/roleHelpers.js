import { ROLE_CARDS, ROLES } from "./roleTypes.js";

const CARD_BY_TYPE = Object.fromEntries(
  ROLE_CARDS.map((card) => [card.value, card]),
);

/** 역할 타입 → 표시 라벨 */
export function getRoleLabel(roleType) {
  return CARD_BY_TYPE[roleType]?.title ?? roleType;
}

export function getRoleSubtitle(roleType) {
  return CARD_BY_TYPE[roleType]?.subtitle ?? "";
}

export function isCustomerRole(roleType) {
  return roleType === ROLES.CUSTOMER;
}

export function requiresDidAuth(roleType) {
  return CARD_BY_TYPE[roleType]?.authPolicy === "did";
}

export function supportsInstantAuth(roleType) {
  return CARD_BY_TYPE[roleType]?.authPolicy === "simple";
}
