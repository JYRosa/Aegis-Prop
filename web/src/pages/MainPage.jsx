import { Link } from "react-router-dom";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import { UploadIcon } from "../components/icons.jsx";
import "./MainPage.css";

export default function MainPage() {
  const { isAuthenticated } = useAccountRoles();
  const analyzeLink = isAuthenticated ? "/analyze" : "/login?next=/analyze";

  return (
    <div className="main-page">
      <section className="bento">
        <article className="tile tile--hero">
          <span className="eyebrow">Risk Check</span>
          <div>
            <h2 className="tile__title gradient-text">
              숨은 독소조항,
              <br />
              계약 전에 짚어드립니다
            </h2>
            <p className="tile__subtitle">
              계약서 이미지를 올리면 특약사항을 읽고, 놓치기 쉬운 위험 조항을
              점검합니다.
            </p>
          </div>
          <Link to={analyzeLink} className="tile__cta">
            무료로 시작하기 →
          </Link>
        </article>

        <article className="tile tile--community">
          <span className="eyebrow">Community</span>
          <h2 className="tile__title">계약 경험과 노하우를 나눕니다</h2>
          <Link to="/community" className="tile__cta">
            커뮤니티 바로가기 →
          </Link>
        </article>

        <article className="tile tile--wide">
          <div className="feature__top">
            <UploadIcon />
          </div>
          <h3 className="feature__title">이렇게 진행됩니다</h3>
          <ol className="flow-steps">
            <li>계약서 이미지 업로드</li>
            <li>특약사항 추출</li>
            <li>위험 조항 분석</li>
          </ol>
        </article>
      </section>
    </div>
  );
}
