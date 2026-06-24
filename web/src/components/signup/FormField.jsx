/** 공통 입력 필드 래퍼 */
export default function FormField({
  id,
  label,
  error,
  children,
  hint,
}) {
  return (
    <div className="signup__field">
      <label className="signup__label" htmlFor={id}>
        {label}
      </label>
      {children}
      {error && <span className="signup__error">{error}</span>}
      {hint && !error && <span className="signup__hint">{hint}</span>}
    </div>
  );
}
