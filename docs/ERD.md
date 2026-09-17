# ERD

PostgreSQL 스키마는 [`backend-main/prisma/schema.prisma`](../backend-main/prisma/schema.prisma)가 기준이다. 벡터 DB와 법령 JSON은 관계형 DB 밖이다.

---

## 관계형 모델

```mermaid
erDiagram
  users ||--o{ posts : writes
  users ||--o{ comments : writes
  users ||--o{ special_terms : extracts
  posts ||--o{ comments : has

  users {
    string id PK
    string email UK
    string password
    string name
    string phone "nullable"
    string birth_date "nullable"
    datetime created_at
  }

  posts {
    string id PK
    string title
    text content
    int view_count
    datetime created_at
    datetime updated_at
    string author_id FK
  }

  comments {
    string id PK
    text content
    datetime created_at
    string post_id FK
    string author_id FK
  }

  special_terms {
    string id PK
    text content
    datetime created_at
    string user_id FK
  }
```

---

## 제약

| 관계 | 규칙 |
|------|------|
| `posts.author_id` → `users.id` | `ON DELETE CASCADE` |
| `comments.author_id` → `users.id` | `ON DELETE CASCADE` |
| `comments.post_id` → `posts.id` | `ON DELETE CASCADE` |
| `special_terms.user_id` → `users.id` | `ON DELETE CASCADE` |
| `users.email` | unique, 필수 |
| 인덱스 | `posts.created_at`, `comments.post_id`, `special_terms(user_id, created_at)` |

가입 API는 현재 `name`, `email`, `password`만 넣는다. `phone`, `birth_date` 컬럼은 스키마에 남아 있고 가입 플로우에서는 쓰지 않는다.

유저 삭제 시 그 사람이 쓴 글·댓글·특약도 함께 삭제된다. 특약은 OCR에서 구간을 찾은 경우에만 행이 생긴다. OCR 전체 텍스트와 LLM 분석 결과는 저장하지 않는다.

---

## RDB 밖 저장소

아래는 ERD에 엔티티로 넣지 않는다. 계약서 분석 파이프라인 전용이다.

| 저장소 | 내용 | 위치 |
|--------|------|------|
| Chroma | 판례 임베딩, 컬렉션 `korean_law_precedents` | `backend-ai/my_vector_db` |
| `detailed_prec_data.json` | 벡터 DB 구축 원본 판례 | `backend-ai/` |
| `raw_prec_data.json` | 판례 메타 목록 | `backend-ai/` |
| `raw_law_data.json` | 주택임대차보호법 등 조문 | `backend-ai/` |

분석 요청의 이미지·OCR 전체 텍스트·LLM 결과는 PostgreSQL에 넣지 않는다. 특약 텍스트만 `special_terms`에 남긴다.

```mermaid
flowchart LR
  PG[(PostgreSQL_users_posts_comments_special_terms)]
  Chroma[(Chroma_precedents)]
  JSON[law_and_prec_JSON]

  PG -.->|"no FK"| Chroma
  JSON --> Chroma
```
