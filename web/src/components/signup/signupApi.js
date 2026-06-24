/**
 * Mock — 민간 간편인증 (PASS / 토스)
 * 실제 연동 시 각 OAuth/PASS SDK로 교체
 */
export async function mockSimpleAuth(provider) {
  await delay(1000);
  return {
    success: true,
    method: provider,
    name: "김민수",
    birthDate: "1995-03-12",
  };
}

/**
 * Mock — 소셜 로그인 (구글 / 카카오 / 네이버)
 */
export async function mockSocialAuth(provider) {
  await delay(900);
  return {
    success: true,
    method: provider,
    name: "이서연",
    birthDate: "1998-07-22",
  };
}

/**
 * Mock — 정부 모바일 신분증(DID) 인증
 * 행안부 DID 방식 — 중개사·집주인 필수
 */
export async function mockDidAuth() {
  await delay(1400);
  return {
    success: true,
    method: "did",
    name: "박준호",
    birthDate: "1987-11-05",
  };
}

/**
 * Mock — 국토부 DB 공인중개사 자격증 진위 확인
 */
export async function verifyRealtorLicense(licenseNumber) {
  await delay(900);
  const normalized = licenseNumber.replace(/\s/g, "");
  const isValid = /^[0-9]{5,12}$/.test(normalized);

  return {
    success: isValid,
    message: isValid
      ? "국토부 DB에서 자격증이 확인되었습니다."
      : "유효하지 않은 자격증 번호입니다. 다시 확인해 주세요.",
  };
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
