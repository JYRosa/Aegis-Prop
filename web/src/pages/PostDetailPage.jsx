import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import {
  fetchPost,
  incrementPostView,
  createComment,
  updatePost,
  deletePost,
} from "../api/postApi.js";
import { ApiError } from "../api/client.js";
import { loginPath } from "../auth/redirect.js";
import PostForm from "../components/PostForm.jsx";
import "./CommunityPage.css";

const VIEWED_PREFIX = "aegis_post_viewed_";

function formatDate(isoString) {
  if (!isoString) return "-";
  return new Date(isoString).toLocaleString("ko-KR", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildCommentTree(comments) {
  const nodes = new Map(
    comments.map((comment) => [comment.id, { ...comment, replies: [] }]),
  );
  const roots = [];

  for (const node of nodes.values()) {
    if (node.parentId && nodes.has(node.parentId)) {
      nodes.get(node.parentId).replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

function AuthorBadge() {
  return <span className="community__author-badge">작성자</span>;
}

function CommentNode({
  node,
  postAuthorId,
  isAuthenticated,
  activeReplyId,
  onReply,
  replyText,
  onReplyText,
  onSubmitReply,
  submitting,
  submitError,
}) {
  const isAuthor = node.authorId === postAuthorId;
  const showReplyForm = activeReplyId === node.id && isAuthenticated;

  return (
    <li className="community__thread">
      <div
        className={`community__comment${node.parentId ? " community__comment--reply" : ""}`}
      >
        <div className="community__comment-meta">
          <span className="community__comment-name">{node.authorName}</span>
          {isAuthor && <AuthorBadge />}
          <span className="community__comment-date">
            {formatDate(node.createdAt)}
          </span>
        </div>
        <p className="community__comment-body">{node.content}</p>
        {isAuthenticated && (
          <button
            type="button"
            className="community__comment-reply-btn"
            onClick={() => onReply(showReplyForm ? null : node.id)}
          >
            {showReplyForm ? "취소" : "답글"}
          </button>
        )}
      </div>

      {showReplyForm && (
        <form
          className="community__write-panel community__write-panel--reply"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmitReply(node.id);
          }}
        >
          <textarea
            className="community__write-textarea"
            placeholder="답글을 입력하세요"
            value={replyText}
            onChange={(e) => onReplyText(e.target.value)}
          />
          {submitError && <p className="community__error">{submitError}</p>}
          <div className="community__write-actions">
            <button
              type="submit"
              className="community__write-submit"
              disabled={submitting}
            >
              {submitting ? "등록 중…" : "답글 등록"}
            </button>
          </div>
        </form>
      )}

      {node.replies.length > 0 && (
        <ul className="community__replies">
          {node.replies.map((child) => (
            <CommentNode
              key={child.id}
              node={child}
              postAuthorId={postAuthorId}
              isAuthenticated={isAuthenticated}
              activeReplyId={activeReplyId}
              onReply={onReply}
              replyText={replyText}
              onReplyText={onReplyText}
              onSubmitReply={onSubmitReply}
              submitting={submitting}
              submitError={submitError}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function PostDetailPage() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const { token, user, isAuthenticated } = useAccountRoles();

  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyText, setReplyText] = useState("");
  const [activeReplyId, setActiveReplyId] = useState(null);
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError("");
      setEditing(false);

      try {
        const res = await fetchPost(postId);
        if (cancelled) return;
        setPost(res.data);

        const viewKey = `${VIEWED_PREFIX}${postId}`;
        if (!sessionStorage.getItem(viewKey)) {
          sessionStorage.setItem(viewKey, "1");
          try {
            const viewRes = await incrementPostView(postId);
            if (!cancelled && viewRes?.data?.viewCount != null) {
              setPost((prev) =>
                prev ? { ...prev, viewCount: viewRes.data.viewCount } : prev,
              );
            }
          } catch {
            sessionStorage.removeItem(viewKey);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "게시글을 불러오지 못했습니다.",
          );
          setPost(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [postId]);

  const threads = useMemo(
    () => buildCommentTree(post?.comments ?? []),
    [post],
  );

  const loginHref = loginPath(`/community/${postId}`);
  const isPostAuthor = Boolean(user?.id && user.id === post?.author?.id);

  const handleCreate = async (content, parentId) => {
    const trimmed = content.trim();
    if (!trimmed) {
      setSubmitError("내용을 입력해 주세요.");
      return;
    }

    setSubmitting(true);
    setSubmitError("");

    try {
      const res = await createComment(token, postId, trimmed, parentId);
      setPost((prev) =>
        prev
          ? { ...prev, comments: [...(prev.comments ?? []), res.data] }
          : prev,
      );
      if (parentId) {
        setReplyText("");
        setActiveReplyId(null);
      } else {
        setCommentText("");
      }
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : "댓글 작성에 실패했습니다.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = async ({ title, content, files, keepImages }) => {
    if (!title || !content) {
      setEditError("제목과 내용을 모두 입력해 주세요.");
      return;
    }

    setEditSubmitting(true);
    setEditError("");

    try {
      const res = await updatePost(token, postId, {
        title,
        content,
        files,
        keepImages,
      });
      setPost((prev) => ({
        ...prev,
        ...res.data,
        comments: prev?.comments ?? [],
      }));
      setEditing(false);
    } catch (err) {
      setEditError(
        err instanceof ApiError ? err.message : "게시글 수정에 실패했습니다.",
      );
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("이 글을 삭제할까요?")) return;

    try {
      await deletePost(token, postId);
      navigate("/community", { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "게시글 삭제에 실패했습니다.",
      );
    }
  };

  if (loading) {
    return (
      <section className="community">
        <p className="community__status">게시글을 불러오는 중…</p>
      </section>
    );
  }

  if (error || !post) {
    return (
      <section className="community">
        <p className="community__status community__status--error">
          {error || "게시글을 찾을 수 없습니다."}
        </p>
        <Link to="/community" className="community__back">
          목록으로
        </Link>
      </section>
    );
  }

  return (
    <section className="community community--detail">
      <Link to="/community" className="community__back">
        ← 목록으로
      </Link>

      {editing ? (
        <PostForm
          initialTitle={post.title}
          initialContent={post.content}
          initialImages={post.images ?? []}
          submitting={editSubmitting}
          error={editError}
          submitLabel="수정"
          onCancel={() => setEditing(false)}
          onSubmit={handleEdit}
        />
      ) : (
        <article className="community__article">
          <header className="community__article-head">
            <div className="community__article-heading">
              <span className="community__eyebrow">Community</span>
              <h1 className="community__title">{post.title}</h1>
            </div>
            <div className="community__article-meta">
              <span>{post.author?.nickname}</span>
              <span>{formatDate(post.createdAt)}</span>
              <span>조회 {post.viewCount}</span>
            </div>
          </header>
          <p className="community__article-body">{post.content}</p>
          {post.images?.length > 0 && (
            <div className="community__article-images">
              {post.images.map((src) => (
                <img
                  key={src}
                  src={src}
                  alt=""
                  className="community__article-img"
                />
              ))}
            </div>
          )}
          {isPostAuthor && (
            <div className="community__article-actions">
              <button
                type="button"
                className="community__comment-reply-btn"
                onClick={() => setEditing(true)}
              >
                수정
              </button>
              <button
                type="button"
                className="community__comment-reply-btn"
                onClick={handleDelete}
              >
                삭제
              </button>
            </div>
          )}
        </article>
      )}

      <section className="community__comments">
        <h2 className="community__comments-title">
          댓글 {post.comments?.length ?? 0}
        </h2>

        {threads.length === 0 && (
          <p className="community__status">아직 댓글이 없습니다.</p>
        )}

        <ul className="community__comment-list">
          {threads.map((node) => (
            <CommentNode
              key={node.id}
              node={node}
              postAuthorId={post.author?.id}
              isAuthenticated={isAuthenticated}
              activeReplyId={activeReplyId}
              onReply={setActiveReplyId}
              replyText={replyText}
              onReplyText={setReplyText}
              onSubmitReply={(parentId) => handleCreate(replyText, parentId)}
              submitting={submitting}
              submitError={submitError}
            />
          ))}
        </ul>

        {isAuthenticated ? (
          <form
            className="community__write-panel"
            onSubmit={(event) => {
              event.preventDefault();
              handleCreate(commentText);
            }}
          >
            <textarea
              className="community__write-textarea"
              placeholder="댓글을 입력하세요"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
            {submitError && !activeReplyId && (
              <p className="community__error">{submitError}</p>
            )}
            <div className="community__write-actions">
              <button
                type="submit"
                className="community__write-submit"
                disabled={submitting}
              >
                {submitting ? "등록 중…" : "댓글 등록"}
              </button>
            </div>
          </form>
        ) : (
          <p className="community__login-hint">
            댓글을 작성하려면{" "}
            <Link to={loginHref} className="community__login-link">
              로그인
            </Link>
            이 필요합니다.
          </p>
        )}
      </section>
    </section>
  );
}
