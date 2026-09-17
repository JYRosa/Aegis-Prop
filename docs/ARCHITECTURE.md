# 아키텍처

Aegis-Prop은 웹 클라이언트, 계정/커뮤니티 API, 계약서 AI API, 외부 LLM으로 나뉜다. 이 문서는 **현재 로컬 개발에서 돌아가는 경계**만 적는다.

---

## 구성

```mermaid
flowchart TB
  subgraph client [Client]
    Web[web_React_Vite]
  end

  subgraph local [Local_services]
    Main[backend_main_Express]
    AI[backend_ai_FastAPI]
    PG[(PostgreSQL_5432)]
    Chroma[(Chroma_my_vector_db)]
  end

  subgraph external [External]
    RunPod[RunPod_DokOut_LLM]
    Law[law.go.kr_DRF]
  end

  Web -->|"/api/v1 and /api/health"| Main
  Main -->|"/api/ai/analyze"| AI
  Main --> PG
  AI --> Chroma
  AI --> RunPod
  AI -.-> Law
```

| 구성 | 역할 | 포트 / 위치 |
|------|------|-------------|
| `web` | React UI, JWT 세션, `/analyze`·`/account` 로그인 가드 | 5173 |
| `backend-main` | 이메일 가입/로그인, 유저, 게시글, 댓글, 특약 저장 | 4000 |
| PostgreSQL | `users`, `posts`, `comments`, `special_terms` | 5432 |
| `backend-ai` | OCR → RAG → LLM 오케스트레이션 (`server.py`) | 8000 |
| Chroma | 판례 임베딩 검색 | `backend-ai/my_vector_db` |
| RunPod | 파인튜닝 LLM (`/analyze`, 선택 `/extract_keyword`) | HTTP 프록시 |
| 국가법령정보센터 | 실시간 판례 보조 | 외부 API |

---

## 프론트 프록시

[`web/vite.config.js`](../web/vite.config.js):

- `/api` → `http://localhost:4000` (`backend-main`)
- `/api/ai` → `http://localhost:8000` (`backend-ai`, 헬스체크·직접 호출용)

계약서 분석 UI는 `/api/v1/contracts/analyze`를 쓴다. 특약 저장은 `backend-main` 책임이다.

---

## 책임 분리

**web**
- 페이지: 홈, 로그인/가입, 계약서 분석, 커뮤니티, 마이페이지
- 인증 상태를 `AccountRoleProvider`가 들고, 분석은 JWT와 함께 `backend-main`으로 업로드한다

**backend-main**
- JWT `{ userId, email }`
- Prisma로 PostgreSQL 접근
- 계약서 분석을 `backend-ai`로 넘기고, 추출된 특약만 `special_terms`에 저장

**backend-ai**
- `ocr.py`: PaddleOCR, 특약 영역 추출 (로컬)
- RAG: Chroma + BM25 + Cross-Encoder 리랭커 (로컬 CPU)
- LLM: RunPod HTTP만 호출 (모델 가중치는 Pod에 있음)

학습된 OCR을 쓸 때도 추론은 로컬 `ocr.py`에 두고, 생성은 RunPod에 두는 것이 현재 결정이다.

---

## 프로세스

로컬에서 같이 켜야 하는 것:

1. PostgreSQL (`backend-main`에서 `docker compose up -d`)
2. 레포 루트 `.env` (없으면 `.env.example`을 복사)
3. `backend-main`: `npm run dev` (4000)
4. `backend-ai`: `uvicorn server:app --host 0.0.0.0 --port 8000`
5. `web`: `npm run dev` (5173)
6. RunPod Pod + HTTP 8000 프록시 (분석 문장 생성)

`backend-ai/main.py`와 `backend-ai-sub/test_rag.py`는 터미널 시험용이며 위 구성에 포함하지 않는다.

---

## 배포 시 그대로 가져갈 경계

```mermaid
flowchart LR
  CDN[Web_static]
  API[Account_API]
  AI[AI_API]
  DB[(Postgres)]
  Vec[(Vector_store)]
  GPU[LLM_GPU]

  CDN --> API
  API --> AI
  API --> DB
  AI --> Vec
  AI --> GPU
```

계정 API와 AI API는 프로세스를 나누는 것이 지금과 같다. 파일을 더 쪼개는 것은 가독성 문제이지, 이 다이어그램의 박스 수와는 별개다.
