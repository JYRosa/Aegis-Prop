import { useState } from "react";
import "./CommunityPage.css";

const DUMMY_POSTS = [
  {
    id: 5,
    title: "강남 신축 매물 정보 공유합니다",
    author: "부동산고수",
    createdAt: "2026-06-18",
    views: 152,
  },
  {
    id: 4,
    title: "전세 계약 시 꼭 확인해야 할 체크리스트",
    author: "안심거래",
    createdAt: "2026-06-17",
    views: 318,
  },
  {
    id: 3,
    title: "Aegis-Prop 안전결제 후기 남깁니다",
    author: "첫집마련",
    createdAt: "2026-06-16",
    views: 87,
  },
  {
    id: 2,
    title: "월세 vs 전세, 요즘 어떤 게 나을까요?",
    author: "고민중",
    createdAt: "2026-06-15",
    views: 245,
  },
  {
    id: 1,
    title: "이사 업체 추천 부탁드립니다",
    author: "이사준비",
    createdAt: "2026-06-14",
    views: 64,
  },
];

export default function CommunityPage() {
  const [keyword, setKeyword] = useState("");

  const handleSearch = (event) => {
    event.preventDefault();
    // TODO: 검색 API 연동
    console.log("검색어:", keyword);
  };

  return (
    <section className="community">
      <div className="community__topbar">
        <div className="community__heading">
          <span className="community__eyebrow">Community</span>
          <h1 className="community__title">커뮤니티</h1>
        </div>
        <button type="button" className="community__write">
          글쓰기
        </button>
      </div>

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

        {DUMMY_POSTS.map((post) => (
          <li className="community__row community__row--post" key={post.id}>
            <span className="community__cell community__cell--center">
              {post.id}
            </span>
            <span className="community__cell community__cell--title">
              {post.title}
            </span>
            <span className="community__cell community__cell--center">
              {post.author}
            </span>
            <span className="community__cell community__cell--center">
              {post.createdAt}
            </span>
            <span className="community__cell community__cell--center">
              {post.views}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
