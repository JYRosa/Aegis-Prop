import { INITIAL_AUTH, INITIAL_PROFILE } from "./authFlowConstants.js";
import { ROLE_STATUS } from "./roleTypes.js";

/** 브라우저 crypto 미지원 환경 대비 */
export function createRoleId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `role_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * 단일 역할 멤버십 엔티티.
 * 통합 계정의 roles[] 배열 원소로 관리됩니다.
 */
export function createAccountRole(roleType, overrides = {}) {
  return {
    id: overrides.id ?? createRoleId(),
    type: roleType,
    status: overrides.status ?? ROLE_STATUS.PENDING,
    auth: { ...INITIAL_AUTH, ...overrides.auth },
    profile: { ...INITIAL_PROFILE, ...overrides.profile },
    createdAt: overrides.createdAt ?? new Date().toISOString(),
  };
}

/**
 * 통합 계정 상태.
 * @property {string|null} userId
 * @property {string|null} email — 계정 공통 이메일
 * @property {import('./roleModel.js').AccountRole[]} roles — 보유 역할 배열
 * @property {string|null} activeRoleId — 현재 전환(Switch)된 역할 ID
 */
export function createAccountState(overrides = {}) {
  const roles = overrides.roles ?? [];

  return {
    userId: overrides.userId ?? null,
    email: overrides.email ?? null,
    roles,
    activeRoleId:
      overrides.activeRoleId ?? (roles.length > 0 ? roles[0].id : null),
  };
}

export function getActiveRole(account) {
  if (!account?.roles?.length) return null;

  const active = account.roles.find((role) => role.id === account.activeRoleId);
  return active ?? account.roles[0];
}

export function getRoleById(account, roleId) {
  return account.roles.find((role) => role.id === roleId) ?? null;
}

export function getRoleByType(account, roleType) {
  return account.roles.find((role) => role.type === roleType) ?? null;
}

export function hasRoleType(account, roleType, status = ROLE_STATUS.ACTIVE) {
  return account.roles.some(
    (role) => role.type === roleType && role.status === status,
  );
}

export function getActiveRoleTypes(account) {
  return account.roles
    .filter((role) => role.status === ROLE_STATUS.ACTIVE)
    .map((role) => role.type);
}

/**
 * 통합 계정에 역할 추가.
 * 동일 type이 이미 있으면 추가하지 않고 기존 역할을 반환합니다.
 */
export function addRole(account, roleType, overrides = {}) {
  const existing = getRoleByType(account, roleType);

  if (existing) {
    return { account, role: existing, added: false };
  }

  const role = createAccountRole(roleType, overrides);
  const roles = [...account.roles, role];

  return {
    account: {
      ...account,
      roles,
      activeRoleId: account.activeRoleId ?? role.id,
    },
    role,
    added: true,
  };
}

/** 현재 활성 역할 전환(Switch) */
export function switchActiveRole(account, roleId) {
  const role = getRoleById(account, roleId);
  if (!role) return account;

  return { ...account, activeRoleId: roleId };
}

/** 역할 멤버십 부분 업데이트 (auth / profile 중첩 병합) */
export function updateRole(account, roleId, patch) {
  const roles = account.roles.map((role) => {
    if (role.id !== roleId) return role;

    return {
      ...role,
      ...patch,
      auth: patch.auth ? { ...role.auth, ...patch.auth } : role.auth,
      profile: patch.profile
        ? { ...role.profile, ...patch.profile }
        : role.profile,
    };
  });

  return { ...account, roles };
}

export function activateRole(account, roleId) {
  return updateRole(account, roleId, { status: ROLE_STATUS.ACTIVE });
}
