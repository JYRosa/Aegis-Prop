import { createAccountRole, createAccountState } from "../auth/roleModel.js";
import { ROLE_STATUS, ROLES } from "../auth/roleTypes.js";

/** 프론트 역할 → 백엔드 Role enum */
const FRONT_TO_API = {
  [ROLES.CUSTOMER]: "TENANT",
  [ROLES.LANDLORD]: "LANDLORD",
  [ROLES.REALTOR]: "BROKER",
};

/** 백엔드 Role enum → 프론트 역할 */
const API_TO_FRONT = {
  TENANT: ROLES.CUSTOMER,
  LANDLORD: ROLES.LANDLORD,
  BROKER: ROLES.REALTOR,
};

export function frontRoleToApi(roleType) {
  return FRONT_TO_API[roleType] ?? roleType?.toUpperCase();
}

export function apiRolesToFront(apiRoles = []) {
  return apiRoles.map((role) => API_TO_FRONT[role] ?? role.toLowerCase());
}

/** API 사용자 응답 → 통합 계정 상태 */
export function apiUserToAccount(user) {
  const roles = (user.roles ?? []).map((apiRole) =>
    createAccountRole(API_TO_FRONT[apiRole] ?? apiRole.toLowerCase(), {
      status: ROLE_STATUS.ACTIVE,
      auth: {
        verified: true,
        method: "api",
        name: user.name ?? "",
        birthDate: user.birthDate ?? "",
      },
    }),
  );

  return createAccountState({
    userId: user.id,
    email: user.email,
    roles,
    activeRoleId: roles[0]?.id ?? null,
  });
}

/** 회원가입 API 요청 본문 생성 */
export function buildSignupPayload({ auth, profile, roleType }) {
  return {
    name: auth.name,
    email: profile.email,
    password: profile.password,
    birthDate: auth.birthDate || undefined,
    roles: [frontRoleToApi(roleType)],
  };
}
