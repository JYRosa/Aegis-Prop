import { useCallback, useRef, useState } from "react";
import { UploadIcon, FileSearchIcon } from "../components/icons.jsx";
import "./ContractAnalyzePage.css";

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic";
const MAX_FILES = 10;
const MAX_SIZE_MB = 20;

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ContractAnalyzePage() {
  const [files, setFiles] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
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

    try {
      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));

      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.detail || `분석 실패 (${res.status})`);
      }

      setResult(data);
    } catch (err) {
      setError(err.message || "분석 중 오류가 발생했습니다.");
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="analyze-page">
      <header className="analyze-page__header">
        <span className="analyze-page__eyebrow">Risk Check</span>
        <h1 className="analyze-page__title gradient-text">계약서 분석</h1>
        <p className="analyze-page__desc">
          계약서 이미지를 업로드하면 AI가 특약사항을 추출하고 독소조항과 위험
          요소를 자동으로 점검합니다. 최대 {MAX_FILES}장까지 업로드할 수 있습니다.
        </p>
      </header>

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
        <span className="analyze-upload__btn">
          <FileSearchIcon width={18} height={18} />
          파일 선택
        </span>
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
        <>
          <div className="analyze-preview">
            {files.map((file, idx) => (
              <div className="analyze-preview__card" key={`${file.name}-${idx}`}>
                <img
                  className="analyze-preview__img"
                  src={URL.createObjectURL(file)}
                  alt={file.name}
                />
                <div className="analyze-preview__info">
                  <p className="analyze-preview__name">{file.name}</p>
                  <p className="analyze-preview__size">{formatSize(file.size)}</p>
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
        </>
      )}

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
              OCR 텍스트 인식 → 특약사항 추출 → 판례 검색 → 위험도 분석
            </p>
          </div>
        </div>
      )}

      {result && (
        <div className="analyze-results">
          {result.special_terms && (
            <section className="analyze-result">
              <h2 className="analyze-result__title">
                <FileSearchIcon width={20} height={20} />
                추출된 특약사항
              </h2>
              <pre className="analyze-result__text">{result.special_terms}</pre>
            </section>
          )}

          {!result.special_terms && result.ocr_text && (
            <section className="analyze-result analyze-result--muted">
              <h2 className="analyze-result__title">
                <FileSearchIcon width={20} height={20} />
                OCR 인식 텍스트
              </h2>
              <p className="analyze-result__notice">
                특약사항 영역을 자동 감지하지 못해 전체 텍스트로 분석했습니다.
              </p>
              <pre className="analyze-result__text">{result.ocr_text}</pre>
            </section>
          )}

          <section className="analyze-result analyze-result--main">
            <h2 className="analyze-result__title">AI 분석 결과</h2>
            <div className="analyze-result__text">{result.analysis}</div>
          </section>

          {result.rag_context && (
            <section className="analyze-result analyze-result--muted">
              <h2 className="analyze-result__title">참고 판례 · 법령</h2>
              <pre className="analyze-result__text">{result.rag_context}</pre>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
