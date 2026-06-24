const SIGNUP_LABELS = ["역할 선택", "본인 인증", "정보 입력"];
const LOGIN_LABELS = ["역할 선택", "본인 인증", "로그인"];

/** 상단 스텝 진행 표시 (회원가입/로그인 공용) */
export default function AuthProgress({
  step,
  labels = SIGNUP_LABELS,
  ariaLabel = "진행 단계",
}) {
  return (
    <div className="signup__progress" aria-label={ariaLabel}>
      {labels.map((label, index) => {
        const stepNo = index + 1;
        const isActive = step === stepNo;
        const isDone = step > stepNo;

        return (
          <div
            key={label}
            className={`signup__progress-item${
              isActive ? " signup__progress-item--active" : ""
            }${isDone ? " signup__progress-item--done" : ""}`}
          >
            <span className="signup__progress-dot">{stepNo}</span>
            <span className="signup__progress-label">{label}</span>
          </div>
        );
      })}
    </div>
  );
}

export { SIGNUP_LABELS, LOGIN_LABELS };
