import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client.js";
import { getMyAnalyses, getMyPosts } from "../api/userApi.js";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import "./MyPage.css";

function formatDate(isoString) {
  if (!isoString) return "-";
  return new Date(isoString).toLocaleDateString("ko-KR");
}

export default function MyPage() {
  const navigate = useNavigate();
  const {
    token,
    user,
    updateProfile,
    deleteAccount,
    logout,
  } = useAccountRoles();

  const [editingNickname, setEditingNickname] = useState(false);
  const [nickname, setNickname] = useState(user?.nickname ?? "");
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [savingNickname, setSavingNickname] = useState(false);

  const [analyses, setAnalyses] = useState([]);
  const [analysesLoading, setAnalysesLoading] = useState(true);
  const [analysesError, setAnalysesError] = useState("");

  const [posts, setPosts] = useState([]);
  const [postTotal, setPostTotal] = useState(0);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState("");

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    setNickname(user?.nickname ?? "");
  }, [user?.nickname]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setAnalysesLoading(true);
      setAnalysesError("");
      try {
        const res = await getMyAnalyses(token, { limit: 5 });
        if (!cancelled) setAnalyses(res.data.items);
      } catch (error) {
        if (!cancelled) {
          setAnalysesError(
            error instanceof ApiError
              ? error.message
              : "분석 내역을 불러오지 못했습니다.",
          );
        }
      } finally {
        if (!cancelled) setAnalysesLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setPostsLoading(true);
      setPostsError("");
      try {
        const res = await getMyPosts(token, { limit: 5 });
        if (!cancelled) {
          setPosts(res.data.items);
          setPostTotal(res.data.pagination.total);
        }
      } catch (error) {
        if (!cancelled) {
          setPostsError(
            error instanceof ApiError
              ? error.message
              : "작성한 글을 불러오지 못했습니다.",
          );
        }
      } finally {
        if (!cancelled) setPostsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const startNicknameEdit = () => {
    setNickname(user?.nickname ?? "");
    setProfileError("");
    setProfileMessage("");
    setEditingNickname(true);
  };

  const cancelNicknameEdit = () => {
    setNickname(user?.nickname ?? "");
    setProfileError("");
    setEditingNickname(false);
  };

  const saveNickname = async (event) => {
    event.preventDefault();
    const trimmed = nickname.trim();

    setProfileError("");
    setProfileMessage("");

    if (trimmed.length < 2 || trimmed.length > 20) {
      setProfileError("닉네임은 2자 이상 20자 이하여야 합니다.");
      return;
    }

    if (trimmed === user?.nickname) {
      setEditingNickname(false);
      return;
    }

    setSavingNickname(true);
    try {
      await updateProfile({ nickname: trimmed });
      setEditingNickname(false);
      setProfileMessage("닉네임이 변경되었습니다.");
    } catch (error) {
      setProfileError(
        error instanceof ApiError
          ? error.message
          : "닉네임을 변경하지 못했습니다.",
      );
    } finally {
      setSavingNickname(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteAccount();
      navigate("/", { replace: true });
    } catch (error) {
      setDeleteError(
        error instanceof ApiError
          ? error.message
          : "회원 탈퇴를 완료하지 못했습니다.",
      );
      setDeleting(false);
    }
  };

  return (
    <section className="my-page">
      <header className="my-page__header">
        <h1 className="my-page__title">마이페이지</h1>
        <p className="my-page__description">
          계정 정보와 서비스 이용 내역을 확인할 수 있습니다.
        </p>
      </header>

      <section className="my-page__section" aria-labelledby="account-heading">
        <h2 id="account-heading" className="my-page__section-title">
          계정 정보
        </h2>

        <dl className="my-page__details">
          <div className="my-page__detail-row">
            <dt>닉네임</dt>
            <dd>
              {editingNickname ? (
                <form className="my-page__edit-form" onSubmit={saveNickname}>
                  <input
                    type="text"
                    className="my-page__input"
                    value={nickname}
                    onChange={(event) => setNickname(event.target.value)}
                    minLength={2}
                    maxLength={20}
                    autoFocus
                    aria-label="새 닉네임"
                    aria-describedby="nickname-feedback"
                  />
                  <button
                    type="submit"
                    className="my-page__button my-page__button--primary"
                    disabled={savingNickname}
                  >
                    {savingNickname ? "저장 중…" : "저장"}
                  </button>
                  <button
                    type="button"
                    className="my-page__button"
                    onClick={cancelNicknameEdit}
                    disabled={savingNickname}
                  >
                    취소
                  </button>
                </form>
              ) : (
                <div className="my-page__value-action">
                  <span>{user?.nickname || "-"}</span>
                  <button
                    type="button"
                    className="my-page__text-button"
                    onClick={startNicknameEdit}
                  >
                    변경
                  </button>
                </div>
              )}
              <div id="nickname-feedback" className="my-page__feedback" aria-live="polite">
                {profileError && <p className="my-page__error">{profileError}</p>}
                {profileMessage && <p className="my-page__success">{profileMessage}</p>}
              </div>
            </dd>
          </div>

          <div className="my-page__detail-row">
            <dt>이메일</dt>
            <dd>{user?.email || "-"}</dd>
          </div>
        </dl>
      </section>

      <section className="my-page__section" aria-labelledby="analyses-heading">
        <h2 id="analyses-heading" className="my-page__section-title">
          계약서 분석 내역
        </h2>

        {analysesLoading && <p className="my-page__status">분석 내역을 불러오는 중…</p>}
        {analysesError && (
          <p className="my-page__status my-page__error">{analysesError}</p>
        )}
        {!analysesLoading && !analysesError && analyses.length === 0 && (
          <div className="my-page__empty">
            <p>아직 분석한 계약서가 없습니다.</p>
            <Link to="/analyze" className="my-page__text-link">
              계약서 분석하기
            </Link>
          </div>
        )}
        {!analysesLoading && !analysesError && analyses.length > 0 && (
          <div className="my-page__analyses">
            <div className="my-page__analysis-row my-page__analysis-row--header" aria-hidden="true">
              <span>분석일</span>
              <span>위험도</span>
              <span>관리</span>
            </div>
            {analyses.map((item) => (
              <div className="my-page__analysis-row" key={item.id}>
                <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
                <span>{item.riskLevel || "확인 필요"}</span>
                <Link
                  to={`/account/analyses/${item.id}`}
                  className="my-page__text-link"
                >
                  결과 보기
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="my-page__section" aria-labelledby="posts-heading">
        <div className="my-page__section-heading">
          <h2 id="posts-heading" className="my-page__section-title">
            내가 쓴 글
          </h2>
          {postTotal > 5 && (
            <Link to="/community" className="my-page__section-link">
              전체 보기
            </Link>
          )}
        </div>

        {postsLoading && <p className="my-page__status">작성한 글을 불러오는 중…</p>}
        {postsError && <p className="my-page__status my-page__error">{postsError}</p>}
        {!postsLoading && !postsError && posts.length === 0 && (
          <div className="my-page__empty">
            <p>아직 작성한 글이 없습니다.</p>
            <Link to="/community" className="my-page__text-link">
              커뮤니티 둘러보기
            </Link>
          </div>
        )}
        {!postsLoading && !postsError && posts.length > 0 && (
          <div className="my-page__posts">
            <div className="my-page__post-row my-page__post-row--header" aria-hidden="true">
              <span>제목</span>
              <span>작성일</span>
            </div>
            {posts.map((post) => (
              <Link
                key={post.id}
                to={`/community/${post.id}`}
                className="my-page__post-row my-page__post-row--item"
              >
                <span className="my-page__post-title">{post.title}</span>
                <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="my-page__section" aria-labelledby="management-heading">
        <h2 id="management-heading" className="my-page__section-title">
          계정 관리
        </h2>
        <div className="my-page__account-actions">
          <button type="button" className="my-page__button" onClick={handleLogout}>
            로그아웃
          </button>
          <button
            type="button"
            className="my-page__text-button my-page__text-button--danger"
            onClick={() => {
              setConfirmDelete(true);
              setDeleteError("");
            }}
          >
            회원 탈퇴
          </button>
        </div>

        {confirmDelete && (
          <div
            className="my-page__delete-confirm"
            role="alertdialog"
            aria-labelledby="delete-account-title"
            aria-describedby="delete-account-description"
          >
            <h3 id="delete-account-title">회원 탈퇴를 진행할까요?</h3>
            <p id="delete-account-description">
              작성한 게시글, 댓글과 저장된 특약사항이 함께 삭제되며 되돌릴 수 없습니다.
            </p>
            {deleteError && <p className="my-page__error">{deleteError}</p>}
            <div className="my-page__delete-actions">
              <button
                type="button"
                className="my-page__button"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                취소
              </button>
              <button
                type="button"
                className="my-page__button my-page__button--danger"
                onClick={handleDeleteAccount}
                disabled={deleting}
              >
                {deleting ? "탈퇴 처리 중…" : "탈퇴하기"}
              </button>
            </div>
          </div>
        )}
      </section>
    </section>
  );
}