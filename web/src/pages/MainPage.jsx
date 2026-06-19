import { Link } from "react-router-dom";
import { VerifiedIcon, ScaleIcon, CommunityIcon } from "../components/icons.jsx";
import "./MainPage.css";

const FEATURES = [
  {
    no: "01",
    Icon: ScaleIcon,
    title: "전문가 법률 상담",
    text: "AI가 발견한 위험 요소, 제휴된 전문 변호사와 즉시 상담하여 해결하세요.",
  },
  {
    no: "02",
    Icon: CommunityIcon,
    title: "안심 세입자 커뮤니티",
    text: "실명 인증된 사용자들의 실제 후기와 안전한 계약 노하우를 공유합니다.",
  },
];

export default function MainPage() {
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
              전문가의 시선으로 계약서를 점검해, 놓치기 쉬운 위험 조항까지
              꼼꼼하게 확인합니다.
            </p>
          </div>
          <Link to="/login" className="tile__cta">
            무료로 시작하기 →
          </Link>
        </article>
        
        <article className="tile tile--contract">
          <span className="eyebrow">Digital Contract</span>
          <h2 className="tile__title">자산을 지키는 전자계약</h2>
          <Link to="/community" className="tile__cta">
            전자계약 하러가기 →
          </Link>
        </article>
        
        <article className="tile tile--cta">
          <div>
            <span className="eyebrow">Safety Report</span>
            <h3 className="cta__title">올인원 안심 리포트</h3>
            <p className="cta__text">
              등기부/건축물/계약서 3중 교차 검증으로 <br />
              계약 전 모든 위험을 철저히 분석합니다.
            </p>
          </div>
          <Link to="/login" className="cta__button">
            리포트 받아보기
          </Link>
        </article>

        {FEATURES.map(({ no, Icon, title, text }) => (
          <article className="tile tile--feature" key={no}>
            <div className="feature__top">
              <Icon />
              <span className="feature__no">{no}</span>
            </div>
            <div>
              <h3 className="feature__title">{title}</h3>
              <p className="feature__text">{text}</p>
            </div>
          </article>
        ))}

        <article className="tile tile--wide">
          <div className="feature__top">
            <VerifiedIcon />
            <span className="feature__no">03</span>
          </div>
          <h3 className="feature__title">스마트 보증금 에스크로</h3>
          <p className="feature__text">
            단순한 전자계약을 넘어, 블록체인 스마트 컨트렉트가 계약부터 정산까지
            당신의 보증금을 철통같이 보호하고 안전하게 반환합니다.
          </p>
        </article>
      </section>
    </div>
  );
}
