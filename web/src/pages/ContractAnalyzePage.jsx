import { useCallback, useRef, useState } from "react";
import { UploadIcon, FileSearchIcon } from "../components/icons.jsx";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import { analyzeContract } from "../api/contractApi.js";
import { trackAnalyticsEvent } from "../utils/analytics.js";
import "./ContractAnalyzePage.css";

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic";
const MAX_FILES = 1;
const MAX_SIZE_MB = 20;

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const ANALYSIS_SECTION_ORDER = ["risk", "judgment", "law", "recommendation"];

function parseAnalysisSections(text) {
  if (typeof text !== "string" || !text.trim()) return [];

  const headerPattern =
    /\[(위험도|판단 근거|관련 법률 및 판례|관련 법령 및 판례|수정 권고사항)\]/g;
  const matches = Array.from(text.matchAll(headerPattern));

  if (matches.length === 0) {
    return [{ key: "analysis", title: "AI 분석 결과", content: text.trim() }];
  }

  const sectionsByKey = {};
  matches.forEach((match, index) => {
    const header = match[1];
    const key =
      header === "위험도"
        ? "risk"
        : header === "판단 근거"
          ? "judgment"
          : header === "수정 권고사항"
            ? "recommendation"
            : "law";
    const title = key === "law" ? "관련 법률 및 판례" : header;
    const start = match.index + match[0].length;
    const end = matches[index + 1]?.index ?? text.length;
    const sectionContent = text.slice(start, end).trim();

    if (sectionContent && !sectionsByKey[key]) {
      sectionsByKey[key] = { key, title, content: sectionContent };
    }
  });

  return ANALYSIS_SECTION_ORDER.map((key) => sectionsByKey[key]).filter(Boolean);
}

function splitRiskContent(content) {
  const levelMatch = content.match(/\b(Level\s*[1-5])\b/i);
  if (!levelMatch) return { level: null, detail: content };

  const before = content.slice(0, levelMatch.index).trim();
  const after = content
    .slice(levelMatch.index + levelMatch[0].length)
    .replace(/^\s*[:：-]?\s*/, "")
    .trim();

  return {
    level: levelMatch[1].replace(/\s+/g, " "),
    detail: [before, after].filter(Boolean).join("\n"),
  };
}

function countSpecialTerms(text) {
  if (typeof text !== "string" || !text.trim()) return 0;
  const numberedClauses = text.match(/^\s*(?:\d{1,2}[.)]|[①-⑳])\s*/gm);
  return numberedClauses?.length || 1;
}

function AnalysisSections({ text }) {
  const sections = parseAnalysisSections(text);

  return (
    <div className="analysis-sections">
      {sections.map((section) => {
        const risk =
          section.key === "risk" ? splitRiskContent(section.content) : null;

        return (
          <section
            className={`analysis-section analysis-section--${section.key}`}
            key={section.key}
          >
            <h3 className="analysis-section__title">{section.title}</h3>
            {risk?.level ? (
              <>
                <p className="analysis-section__risk-level">{risk.level}</p>
                {risk.detail && (
                  <div className="analysis-section__body">{risk.detail}</div>
                )}
              </>
            ) : (
              <div className="analysis-section__body">{section.content}</div>
            )}
          </section>
        );
      })}
    </div>
  );
}

export default function ContractAnalyzePage() {
  const { token } = useAccountRoles();
  const [files, setFiles] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [specialTermsExpanded, setSpecialTermsExpanded] = useState(false);
  const inputRef = useRef(null);

  const addFiles = useCallback((incoming) => {
    const valid = Array.from(incoming).filter((f) => {
      if (!f.type.startsWith("image/")) return false;
      if (f.size > MAX_SIZE_MB * 1024 * 1024) return false;
      return true;
    });

    setFiles((prev) => [...prev, ...valid].slice(0, MAX_FILES));
  }, []);

  const removeFile = useCallback((idx) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    setResult(null);
    setError("");
    setSpecialTermsExpanded(false);
  }, []);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragOver(false);
      addFiles(e.dataTransfer.files);
    },
    [addFiles],
  );

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => setDragOver(false), []);

  const handleInputChange = useCallback(
    (e) => {
      addFiles(e.target.files);
      e.target.value = "";
    },
    [addFiles],
  );

  const handleAnalyze = async () => {
    if (files.length === 0) return;

    setAnalyzing(true);
    setResult(null);
    setError("");
    setSpecialTermsExpanded(false);
    trackAnalyticsEvent("ANALYSIS_START");

    try {
      const payload = await analyzeContract(token, files);
      setResult(payload.data);
      trackAnalyticsEvent("ANALYSIS_SUCCESS");
    } catch (err) {
      setError(err.message || "분석 중 오류가 발생했습니다.");
      trackAnalyticsEvent("ANALYSIS_ERROR");
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="analyze-page">
      <header className="analyze-page__header">
        <span className="analyze-page__eyebrow">Risk Check</span>
        <h1 className="analyze-page__title">계약서 분석</h1>
        <p className="analyze-page__desc">
          계약서 이미지를 업로드하면 AI가 특약사항을 추출하고 독소조항과 위험
          요소를 자동으로 점검합니다. 최대 {MAX_FILES}장까지 업로드할 수 있습니다.
        </p>
      </header>

      <div className="analyze-workspace">
        <section
          className="analyze-panel analyze-panel--upload"
          aria-labelledby="contract-upload-heading"
        >
          <h2 className="analyze-panel__title" id="contract-upload-heading">
            계약서
          </h2>

          <div
            className={`analyze-upload${dragOver ? " is-dragover" : ""}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
          >
            <UploadIcon className="analyze-upload__icon" />
            <span className="analyze-upload__label">
              계약서 이미지를 드래그하거나 클릭하여 업로드
            </span>
            <span className="analyze-upload__hint">
              JPG, PNG, WebP, HEIC 지원 &middot; 파일당 최대 {MAX_SIZE_MB}MB
            </span>
            <div className="analyze-upload__controls">
              <span className="analyze-upload__btn">
                <FileSearchIcon width={18} height={18} />
                파일 선택
              </span>

              {files.length > 0 && (
                <div
                  className="analyze-preview"
                  onClick={(e) => e.stopPropagation()}
                >
                  {files.map((file, idx) => (
                    <div
                      className="analyze-preview__card"
                      key={`${file.name}-${idx}`}
                    >
                      <img
                        className="analyze-preview__img"
                        src={URL.createObjectURL(file)}
                        alt={file.name}
                      />
                      <div className="analyze-preview__info">
                        <p className="analyze-preview__name">{file.name}</p>
                        <p className="analyze-preview__size">
                          {formatSize(file.size)}
                        </p>
                      </div>
                      <button
                        className="analyze-preview__remove"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFile(idx);
                        }}
                        aria-label={`${file.name} 제거`}
                      >
                        &times;
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              multiple
              className="analyze-upload__input"
              onChange={handleInputChange}
            />
          </div>

          {files.length > 0 && (
            <div className="analyze-submit">
              <div className="analyze-submit__info">
                <span className="analyze-submit__count">
                  {files.length}개 파일 선택됨
                </span>
                <span className="analyze-submit__tip">
                  업로드 후 AI가 특약사항을 추출하고 독소조항을 분석합니다
                </span>
              </div>
              <button
                className="analyze-submit__btn"
                onClick={handleAnalyze}
                disabled={analyzing}
              >
                {analyzing ? "분석 중…" : "분석 시작하기 →"}
              </button>
            </div>
          )}
        </section>

        <section
          className="analyze-panel analyze-panel--result"
          aria-labelledby="analysis-result-heading"
        >
          <h2 className="analyze-panel__title" id="analysis-result-heading">
            분석 결과
          </h2>

          {error && (
            <div className="analyze-result analyze-result--error">
              <p className="analyze-result__error">{error}</p>
            </div>
          )}

          {analyzing && (
            <div className="analyze-result">
              <div className="analyze-result__loading">
                <div className="analyze-spinner" />
                <p>AI가 계약서를 분석하고 있습니다…</p>
                <p className="analyze-result__loading-sub">
                  OCR 스캔 → 특약사항 추출 → 전처리 → 판례 검색 → 위험도 분석
                </p>
              </div>
            </div>
          )}

          {!analyzing && !error && !result && (
            <div className="analyze-result-empty">
              <p>
                계약서를 업로드하고 분석을 시작하면 결과가 여기에 표시됩니다.
              </p>
            </div>
          )}

          {!analyzing && result && (
            <div className="analyze-results">
              {result.special_terms ? (
                <>
                  <AnalysisSections text={result.analysis} />

                  <section className="analyze-terms">
                    <div className="analyze-terms__summary">
                      <div>
                        <h3 className="analyze-terms__title">
                          추출된 특약사항
                        </h3>
                        <p className="analyze-terms__count">
                          {countSpecialTerms(result.special_terms)}개의 특약사항이
                          추출되었습니다.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="analyze-terms__toggle"
                        aria-expanded={specialTermsExpanded}
                        aria-controls="extracted-special-terms"
                        onClick={() =>
                          setSpecialTermsExpanded((expanded) => !expanded)
                        }
                      >
                        {specialTermsExpanded ? "접기" : "펼쳐보기"}
                      </button>
                    </div>
                    {specialTermsExpanded && (
                      <pre
                        className="analyze-result__text analyze-terms__content"
                        id="extracted-special-terms"
                      >
                        {result.special_terms}
                      </pre>
                    )}
                    {result.saved && (
                      <p className="analyze-result__notice">
                        분석 결과가 계정에 저장되었습니다.
                      </p>
                    )}
                  </section>

                  {result.rag_context && (
                    <section className="analyze-result analyze-result--muted">
                      <h2 className="analyze-result__title">
                        참고 판례 · 법령
                      </h2>
                      <pre className="analyze-result__text">
                        {result.rag_context}
                      </pre>
                    </section>
                  )}
                </>
              ) : (
                <section className="analyze-result analyze-result--muted">
                  <h2 className="analyze-result__title">
                    <FileSearchIcon width={20} height={20} />
                    특약사항을 찾지 못했습니다
                  </h2>
                  <p className="analyze-result__notice">
                    특약 영역을 감지하지 못해 분석을 진행하지 않았습니다. 특약이
                    보이는 페이지를 선명하게 다시 올려 주세요.
                  </p>
                </section>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
