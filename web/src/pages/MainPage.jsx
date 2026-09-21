import { Link } from "react-router-dom";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import "./MainPage.css";

export default function MainPage() {
  const { isAuthenticated } = useAccountRoles();
  const analyzeLink = isAuthenticated ? "/analyze" : "/login?next=/analyze";

  return (
    <div className="home">
      <section className="home-top">
        <div className="home-intro">
          <p className="home-kicker">계약 리스크 검토</p>
          <h1 className="home-title">
            숨은 독소조항,
            <br />
            계약 전에 짚어드립니다
          </h1>
          <p className="home-lead">
            계약서 이미지를 올리면 특약사항을 읽고, 놓치기 쉬운 위험 조항을
            점검합니다.<br></br><br></br>
            *특약 사항 외 모든 정보는 저장되지않습니다.
          </p>
          <Link to={analyzeLink} className="home-cta">
            무료로 시작하기
          </Link>
        </div>

        <div className="home-side">
          <div className="home-community">
            <p className="home-kicker">커뮤니티</p>
            <h2 className="home-side-title">계약 경험과 노하우를 나눕니다</h2>
            <p className="home-side-copy">
              실제 계약에서 겪은 쟁점과 확인 포인트를 공유합니다.
            </p>
            <Link to="/community" className="home-text-link">
              게시판 바로가기
            </Link>
          </div>

          <ol className="home-process">
            <li className="home-process__item">
              <span className="home-process__num">01</span>
              <div>
                <strong>계약서 업로드</strong>
                <p>특약이 보이는 페이지를 이미지로 올립니다.</p>
              </div>
            </li>
            <li className="home-process__item">
              <span className="home-process__num">02</span>
              <div>
                <strong>특약사항 추출</strong>
                <p>표준 서식 밖의 개별 합의 문장을 가려냅니다.</p>
              </div>
            </li>
            <li className="home-process__item">
              <span className="home-process__num">03</span>
              <div>
                <strong>위험 조항 분석</strong>
                <p>분쟁으로 이어지기 쉬운 조항을 표시합니다.</p>
              </div>
            </li>
          </ol>
        </div>
      </section>

      <section className="home-body" aria-labelledby="home-scope-title">
        <header className="home-body__head">
          <p className="home-kicker">검토 범위</p>
          <h2 id="home-scope-title" className="home-body__title">
            특약 문장 단위로 위험을 가립니다
          </h2>
        </header>

        <dl className="home-scope">
          <div className="home-scope__row">
            <dt>특약사항</dt>
            <dd>표준 계약서에 없는 개별 합의를 먼저 읽습니다.</dd>
          </div>
          <div className="home-scope__row">
            <dt>위험 조항</dt>
            <dd>
              보증금, 중개보수, 원상회복처럼 분쟁이 잦은 문장을 표시합니다.
            </dd>
          </div>
          <div className="home-scope__row">
            <dt>참고 근거</dt>
            <dd>관련 법령과 판례를 함께 제시해 판단 근거를 남깁니다.</dd>
          </div>
        </dl>
      </section>

      <section className="home-note" aria-labelledby="home-note-title">
        <p className="home-kicker" id="home-note-title">이용 안내</p>
        <p className="home-note__copy">
          분석은 로그인 후 이용할 수 있습니다. 게시판은 누구나 읽을 수 있고,
          글쓰기와 댓글은 계정이 필요합니다.
        </p>
      </section>
    </div>
  );
}
