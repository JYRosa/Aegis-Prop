import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import { fetchPosts, createPost } from "../api/postApi.js";
import { ApiError } from "../api/client.js";
import PostForm from "../components/PostForm.jsx";
import "./CommunityPage.css";

function formatDate(isoString) {
  if (!isoString) return "-";
  return new Date(isoString).toLocaleDateString("ko-KR");
}

export default function CommunityPage() {
  const navigate = useNavigate();
  const { token, isAuthenticated } = useAccountRoles();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [keyword, setKeyword] = useState("");
  const [showWrite, setShowWrite] = useState(false);
  const [writeError, setWriteError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadPosts = async () => {
    setLoading(true);
    setError("");

    try {
      const res = await fetchPosts();
      setPosts(res.data.items);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "게시글을 불러오지 못했습니다.";
      setError(
        message.includes("500") || message.includes("실패")
          ? "서버에 연결할 수 없습니다. 백엔드가 실행 중인지 확인해 주세요."
          : message,
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts();
  }, []);

  const handleSearch = (event) => {
    event.preventDefault();
    // TODO: 검색 API 연동
  };

  const filteredPosts = keyword.trim()
    ? posts.filter((post) =>
        post.title.toLowerCase().includes(keyword.trim().toLowerCase()),
      )
    : posts;

  const handleWriteSubmit = async ({ title, content, files, keepImages }) => {
    setWriteError("");

    if (!title || !content) {
      setWriteError("제목과 내용을 모두 입력해 주세요.");
      return;
    }

    setSubmitting(true);

    try {
      await createPost(token, { title, content, files, keepImages });
      setShowWrite(false);
      await loadPosts();
    } catch (err) {
      setWriteError(
        err instanceof ApiError ? err.message : "게시글 작성에 실패했습니다.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="community">
      <div className="community__topbar">
        <div className="community__heading">
          <span className="community__eyebrow">Community</span>
          <h1 className="community__title">커뮤니티</h1>
        </div>
        <button
          type="button"
          className="community__write"
          onClick={() => {
            if (!isAuthenticated) {
              navigate("/login?next=/community");
              return;
            }
            setShowWrite((prev) => !prev);
          }}
          title={!isAuthenticated ? "로그인 후 글쓰기가 가능합니다" : ""}
        >
          {showWrite ? "닫기" : "글쓰기"}
        </button>
      </div>

      {showWrite && isAuthenticated && (
        <PostForm
          submitting={submitting}
          error={writeError}
          submitLabel="등록"
          onCancel={() => setShowWrite(false)}
          onSubmit={handleWriteSubmit}
        />
      )}

      <form className="community__search" onSubmit={handleSearch}>
        <input
          type="text"
          className="community__search-input"
          placeholder="게시글 제목을 검색하세요"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
        />
        <button type="submit" className="community__search-button">
          검색
        </button>
      </form>

      <ul className="community__list">
        <li className="community__row community__row--header">
          <span className="community__cell community__cell--center">번호</span>
          <span className="community__cell">제목</span>
          <span className="community__cell community__cell--center">작성자</span>
          <span className="community__cell community__cell--center">작성일</span>
          <span className="community__cell community__cell--center">조회수</span>
        </li>

        {loading && (
          <li className="community__status">게시글을 불러오는 중…</li>
        )}
        {error && <li className="community__status community__status--error">{error}</li>}
        {!loading && !error && filteredPosts.length === 0 && (
          <li className="community__status">등록된 게시글이 없습니다.</li>
        )}

        {!loading &&
          !error &&
          filteredPosts.map((post, index) => (
            <li key={post.id}>
              <Link
                to={`/community/${post.id}`}
                className="community__row community__row--post"
              >
                <span className="community__cell community__cell--center">
                  {filteredPosts.length - index}
                </span>
                <span className="community__cell community__cell--title">
                  {post.title}
                </span>
                <span className="community__cell community__cell--center">
                  {post.authorName}
                </span>
                <span className="community__cell community__cell--center">
                  {formatDate(post.createdAt)}
                </span>
                <span className="community__cell community__cell--center">
                  {post.viewCount}
                </span>
              </Link>
            </li>
          ))}
      </ul>
    </section>
  );
}
