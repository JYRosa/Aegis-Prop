import { useEffect, useState } from "react";

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/heic";
const MAX_IMAGES = 5;

export default function PostForm({
  initialTitle = "",
  initialContent = "",
  initialImages = [],
  submitting = false,
  error = "",
  submitLabel = "등록",
  onCancel,
  onSubmit,
}) {
  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);
  const [keptImages, setKeptImages] = useState(initialImages);
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  const remaining = MAX_IMAGES - keptImages.length - files.length;

  const handleFiles = (incoming) => {
    const next = Array.from(incoming).filter((file) =>
      file.type.startsWith("image/"),
    );
    setFiles((prev) =>
      [...prev, ...next].slice(0, MAX_IMAGES - keptImages.length),
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({
      title: title.trim(),
      content: content.trim(),
      files,
      keepImages: keptImages,
    });
  };

  return (
    <form className="community__write-panel" onSubmit={handleSubmit}>
      <input
        className="community__write-input"
        placeholder="제목"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <textarea
        className="community__write-textarea"
        placeholder="내용을 입력하세요"
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />

      <div className="community__image-row">
        {keptImages.map((src) => (
          <div className="community__image-chip" key={src}>
            <img src={src} alt="" className="community__image-thumb" />
            <button
              type="button"
              className="community__image-remove"
              aria-label="이미지 제거"
              onClick={() =>
                setKeptImages((prev) => prev.filter((item) => item !== src))
              }
            >
              ×
            </button>
          </div>
        ))}
        {previews.map((src, idx) => (
          <div className="community__image-chip" key={`${src}-${idx}`}>
            <img src={src} alt="" className="community__image-thumb" />
            <button
              type="button"
              className="community__image-remove"
              aria-label="이미지 제거"
              onClick={() =>
                setFiles((prev) => prev.filter((_, fileIdx) => fileIdx !== idx))
              }
            >
              ×
            </button>
          </div>
        ))}
        {remaining > 0 && (
          <label className="community__image-add">
            이미지 첨부
            <input
              type="file"
              accept={ACCEPT}
              multiple
              hidden
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>
      <p className="community__image-hint">
        JPG, PNG, WebP, GIF · 최대 {MAX_IMAGES}장 · 장당 5MB
      </p>

      {error && <p className="community__error">{error}</p>}
      <div className="community__write-actions">
        {onCancel && (
          <button
            type="button"
            className="community__write-cancel"
            onClick={onCancel}
          >
            취소
          </button>
        )}
        <button
          type="submit"
          className="community__write-submit"
          disabled={submitting}
        >
          {submitting ? "저장 중…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
