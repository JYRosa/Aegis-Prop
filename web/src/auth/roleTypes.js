/**
 * 통합 계정 내 역할(Role) 타입 정의.
 * 하나의 계정이 임차인·집주인·중개사 역할을 배열로 보유할 수 있습니다.
 */
export const ROLES = {
  CUSTOMER: "customer",
  REALTOR: "realtor",
  LANDLORD: "landlord",
};

/** 역할 멤버십 상태 */
export const ROLE_STATUS = {
  PENDING: "pending",
  ACTIVE: "active",
  SUSPENDED: "suspended",
};

export const ROLE_CARDS = [
  {
    value: ROLES.CUSTOMER,
    title: "일반 고객",
    subtitle: "임차인",
    desc: "매물 탐색과 안전한 계약을 시작합니다.",
    icon: "home",
    authPolicy: "simple",
  },
  {
    value: ROLES.REALTOR,
    title: "공인중개사",
    subtitle: "중개인",
    desc: "국가 공인 DID 인증 후 중개 서비스를 이용합니다.",
    icon: "badge",
    authPolicy: "did",
  },
  {
    value: ROLES.LANDLORD,
    title: "집주인",
    subtitle: "임대인",
    desc: "DID 인증 후 매물을 등록하고 관리합니다.",
    icon: "key",
    authPolicy: "did",
  },
];

export const ALL_ROLE_TYPES = ROLE_CARDS.map((card) => card.value);
