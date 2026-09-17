# 데이터 플로우

현재 웹 서비스 기준으로, 요청이 어디서 어디로 가는지만 정리한다. 소셜 로그인·역할·전자계약은 포함하지 않는다.

개발용 CLI [`backend-ai/main.py`](../backend-ai/main.py)는 배포 경로가 아니다. 웹의 분석 진입점은 `POST /api/v1/contracts/analyze`이고, OCR·RAG·LLM은 [`backend-ai/server.py`](../backend-ai/server.py)가 수행한다.

---

## 전체 한눈에

```mermaid
flowchart LR
  Browser[Browser]
  Web[web_5173]
  Main[backend_main_4000]
  AI[backend_ai_8000]
  PG[(PostgreSQL)]
  Chroma[(Chroma_vector_db)]
  RunPod[RunPod_LLM]
  LawAPI[law.go.kr]

  Browser --> Web
  Web -->|"/api/v1 auth posts comments contracts"| Main
  Main -->|"/api/ai/analyze"| AI
  Main --> PG
  AI --> Chroma
  AI --> RunPod
  AI -.-> LawAPI
```

---

## 1. 인증

브라우저 → Vite(5173) → `backend-main`(4000) → PostgreSQL.

| 단계 | 경로 | 저장 |
|------|------|------|
| 회원가입 | `POST /api/v1/auth/signup` | `users` 행 생성, JWT 발급 |
| 로그인 | `POST /api/v1/auth/login` | JWT 발급 |
| 세션 | 프론트 `localStorage` (`aegis_token`) | `GET /api/v1/users/me`로 복원 |

`/analyze`, `/account`는 로그인 필수. 비로그인이면 `/login?next=...`로 보낸 뒤, 성공 시 원래 경로로 돌아간다.

```mermaid
sequenceDiagram
  participant User
  participant Web
  participant Main as backend_main
  participant DB as PostgreSQL

  User->>Web: signup or login form
  Web->>Main: POST /api/v1/auth/signup_or_login
  Main->>DB: insert or find users
  DB-->>Main: user row
  Main-->>Web: JWT plus user id email name
  Web->>Web: save token in localStorage
  User->>Web: open /analyze
  Web->>Main: GET /api/v1/users/me Bearer JWT
  Main-->>Web: session ok
```

---

## 2. 커뮤니티

목록은 공개, 글쓰기·댓글은 JWT 필요.

| 동작 | API |
|------|-----|
| 목록·상세 | `GET /api/v1/posts`, `GET /api/v1/posts/:id` |
| 작성·수정·삭제 | JWT, 작성자만 수정/삭제 |
| 댓글 | `POST /api/v1/posts/:id/comments` 등 |

테이블: `users` ← `posts`, `users` ← `comments`, `posts` ← `comments`.

```mermaid
sequenceDiagram
  participant User
  participant Web
  participant Main as backend_main
  participant DB as PostgreSQL

  User->>Web: open /community
  Web->>Main: GET /api/v1/posts
  Main->>DB: select posts and authors
  DB-->>Web: list

  User->>Web: write post
  Web->>Main: POST /api/v1/posts Bearer JWT
  Main->>DB: insert posts
  DB-->>Web: created post
```

---

## 3. 계약서 분석

로그인 후에만 업로드한다. 웹은 `backend-main`으로 보내고, 메인이 `backend-ai:8000`을 호출한다. 추출된 특약만 `special_terms` 테이블에 저장한다. OCR 전체 텍스트와 LLM 분석 결과는 DB에 넣지 않는다.

```
이미지
  → POST /api/v1/contracts/analyze (JWT)
  → backend-ai PaddleOCR 3.x (ocr.py, 로컬)
  → 특약사항 구간 추출 · 오탈자 전처리
  → 특약이 없으면 422 (RAG/LLM 호출 없음)
  → RAG: Chroma + BM25 + reranker
  → 선택: 국가법령정보센터 판례
  → RunPod POST /analyze
  → 정제된 특약을 PostgreSQL special_terms insert
  → JSON
```

응답 필드: `ocr_text`, `special_terms`, `analysis`, `rag_context`, `saved`.

```mermaid
sequenceDiagram
  participant User
  participant Web
  participant Main as backend_main
  participant DB as PostgreSQL
  participant AI as backend_ai
  participant OCR as ocr_py
  participant RAG as Chroma_BM25_reranker
  participant Law as law_go_kr
  participant LLM as RunPod

  User->>Web: upload contract images
  Web->>Main: POST /api/v1/contracts/analyze JWT multipart
  Main->>AI: POST /api/ai/analyze multipart
  AI->>OCR: process_images
  OCR-->>AI: full_text special_terms
  AI->>LLM: extract_keyword optional
  AI->>RAG: retrieve by keyword
  RAG-->>AI: top precedents
  AI->>Law: live precedent optional
  Law-->>AI: summary or skip
  AI->>LLM: POST /analyze clause plus law
  LLM-->>AI: analysis text
  AI-->>Main: ocr_text special_terms analysis rag_context
  alt special_terms present
    Main->>DB: insert special_terms
  end
  Main-->>Web: ocr_text special_terms analysis rag_context saved
```

OCR은 로컬 `ocr.py`에서 수행하고, 생성 모델만 RunPod을 호출한다. `main.py`는 배포 경로가 아니다.
