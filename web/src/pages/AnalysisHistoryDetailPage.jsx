import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client.js";
import { getMyAnalysis } from "../api/userApi.js";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import "./ContractAnalyzePage.css";
import "./AnalysisHistoryDetailPage.css";

function formatDate(isoString) {
  if (!isoString) return "-";
  return new Date(isoString).toLocaleDateString("ko-KR");
}

export default function AnalysisHistoryDetailPage() {
  const { analysisId } = useParams();
  const { token } = useAccountRoles();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await getMyAnalysis(token, analysisId);
        if (!cancelled) setRecord(res.data);
      } catch (requestError) {
        if (!cancelled) {
          setError(
            requestError instanceof ApiError
              ? requestError.message
              : "분석 결과를 불러오지 못했습니다.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [analysisId, token]);

  if (loading) {
    return <p className="analysis-history__status">분석 결과를 불러오는 중…</p>;
  }

  if (error) {
    return (
      <section className="analysis-history__status">
        <p>{error}</p>
        <Link to="/account">마이페이지로 돌아가기</Link>
      </section>
    );
  }

  return (
    <div className="analyze-page analysis-history">
      <header className="analyze-page__header">
        <Link to="/account" className="analysis-history__back">
          마이페이지로 돌아가기
        </Link>
        <h1 className="analyze-page__title">계약서 분석 결과</h1>
        <dl className="analysis-history__meta">
          <div>
            <dt>분석일</dt>
            <dd>{formatDate(record.createdAt)}</dd>
          </div>
          <div>
            <dt>위험도</dt>
            <dd>{record.riskLevel || "확인 필요"}</dd>
          </div>
        </dl>
      </header>

      <div className="analyze-results">
        <section className="analyze-result">
          <h2 className="analyze-result__title">추출된 특약사항</h2>
          <pre className="analyze-result__text">{record.specialTerms}</pre>
        </section>

        <section className="analyze-result analyze-result--main">
          <h2 className="analyze-result__title">AI 분석 결과</h2>
          <div className="analyze-result__text">{record.analysis}</div>
        </section>

        {record.ragContext && (
          <section className="analyze-result analyze-result--muted">
            <h2 className="analyze-result__title">참고 판례 · 법령</h2>
            <pre className="analyze-result__text">{record.ragContext}</pre>
          </section>
        )}
      </div>
    </div>
  );
}