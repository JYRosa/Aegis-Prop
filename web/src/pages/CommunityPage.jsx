import { useState } from "react";
import styled from "styled-components";

const Wrapper = styled.section`
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
`;

const TopBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const Title = styled.h1`
  margin: 0;
  font-size: 1.9rem;
  font-weight: 800;
  color: #111827;
`;

const WriteButton = styled.button`
  padding: 0.65rem 1.25rem;
  border: 1px solid #111827;
  border-radius: 8px;
  background: #111827;
  color: #ffffff;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: #1f2937;
  }
`;

const SearchBar = styled.form`
  display: flex;
  gap: 0.5rem;
`;

const SearchInput = styled.input`
  flex: 1;
  padding: 0.7rem 0.9rem;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 0.95rem;
  outline: none;

  &:focus {
    border-color: #6b7280;
  }
`;

const SearchButton = styled.button`
  padding: 0.7rem 1.5rem;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  background: #f9fafb;
  font-size: 0.95rem;
  font-weight: 600;
  color: #374151;
  cursor: pointer;

  &:hover {
    background: #f3f4f6;
  }
`;

const List = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 2px solid #e5e7eb;
`;

const HeaderRow = styled.li`
  display: grid;
  grid-template-columns: 64px 1fr 120px 120px 80px;
  gap: 1rem;
  padding: 0.85rem 1rem;
  font-size: 0.85rem;
  font-weight: 700;
  color: #6b7280;
  border-bottom: 1px solid #e5e7eb;
`;

const PostRow = styled.li`
  display: grid;
  grid-template-columns: 64px 1fr 120px 120px 80px;
  gap: 1rem;
  padding: 1rem;
  font-size: 0.95rem;
  color: #374151;
  border-bottom: 1px solid #f3f4f6;

  &:hover {
    background: #fafafa;
  }
`;

const Cell = styled.span`
  text-align: ${({ $align }) => $align || "left"};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const PostTitle = styled(Cell)`
  font-weight: 600;
  color: #111827;
`;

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
    <Wrapper>
      <TopBar>
        <Title>커뮤니티</Title>
        <WriteButton type="button">글쓰기</WriteButton>
      </TopBar>

      <SearchBar onSubmit={handleSearch}>
        <SearchInput
          type="text"
          placeholder="게시글 제목을 검색하세요"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
        />
        <SearchButton type="submit">검색</SearchButton>
      </SearchBar>

      <List>
        <HeaderRow>
          <Cell $align="center">번호</Cell>
          <Cell>제목</Cell>
          <Cell $align="center">작성자</Cell>
          <Cell $align="center">작성일</Cell>
          <Cell $align="center">조회수</Cell>
        </HeaderRow>

        {DUMMY_POSTS.map((post) => (
          <PostRow key={post.id}>
            <Cell $align="center">{post.id}</Cell>
            <PostTitle>{post.title}</PostTitle>
            <Cell $align="center">{post.author}</Cell>
            <Cell $align="center">{post.createdAt}</Cell>
            <Cell $align="center">{post.views}</Cell>
          </PostRow>
        ))}
      </List>
    </Wrapper>
  );
}
