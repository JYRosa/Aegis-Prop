# AGENTS.md

Aegis-Prop 저장소에서 작업하는 모든 AI 코딩 에이전트(Claude Code, OpenAI Codex 등)를 위한 공통 규칙이다. 특정 AI 제품에 종속되지 않은 프로젝트 공용 기준이며, 코드를 수정하기 전에 반드시 읽는다.

---

## 1. Project Overview

Aegis-Prop은 부동산 임대차 계약서의 특약사항을 분석하는 서비스다.

핵심 파이프라인:

```
계약서 이미지
  → PaddleOCR
  → 특약사항 추출
  → 키워드 추출
  → RAG (판례/법령 검색)
  → Fine-tuned LLM
  → 위험도 분석
  → 수정 권고사항
```

특약사항이 OCR에서 발견되지 않으면 파이프라인은 즉시 중단(422)되고 RAG/LLM은 호출되지 않는다. 최종적으로 DB에는 추출된 특약 텍스트만 저장되며, OCR 원문 전체와 LLM 분석 결과는 저장하지 않는다.

---

## 2. Architecture

실제 코드와 `docs/ARCHITECTURE.md` 기준. 오래된 루트 `README.md`, 루트 `package.json`, 루트 `docker-compose.yml`은 예전 구조(`backend/` 단일 폴더, 포트 3000)를 가리키므로 신뢰하지 않는다.

| 구성요소 | 역할 |
|---|---|
| `web` | React + Vite 프론트엔드. 페이지: 메인/로그인/회원가입/계약서 분석(`/analyze`)/커뮤니티/마이페이지(`/account`). `/analyze`, `/account`는 로그인 필수(`RequireAuth`). Vite 프록시로 `/api`→backend-main(4000), `/api/ai`→backend-ai(8000) |
| `backend-main` | Node.js + Express + Prisma. 계정(JWT 발급/검증), 커뮤니티(게시글/댓글) CRUD, 계약서 분석 요청을 `backend-ai`로 프록시하고 추출된 특약만 저장. 포트 4000 |
| `backend-ai` | Python FastAPI. `server.py`가 실제 서비스 진입점. OCR → 키워드 추출(RunPod) → RAG(Chroma+BM25+리랭커) → 국가법령정보센터 실시간 판례(선택) → RunPod LLM 분석까지 한 엔드포인트(`POST /api/ai/analyze`)에서 오케스트레이션. 포트 8000. `main.py`는 터미널 CLI 테스트 전용이며 서비스 경로가 아니다 |
| `backend-ai-sub` | `test_ocr.py`, `test_rag.py` 등 수동 검증 스크립트. 실제 서비스 구성에 포함되지 않는다 |
| PostgreSQL | 서비스 데이터 저장소. 테이블: `users`, `posts`, `comments`(자기참조 대댓글), `special_terms`. `backend-main/docker-compose.yml`로 로컬 기동 |
| Prisma | `backend-main`의 ORM. 스키마는 `backend-main/prisma/schema.prisma`가 유일한 기준 |
| Chroma | RAG용 벡터 스토어. `backend-ai/my_vector_db`, 컬렉션 `korean_law_precedents`. 관계형 DB와 FK 관계 없음 |
| RunPod | 파인튜닝된 LLM을 호스팅하는 외부 GPU 서버. `backend-ai`가 HTTP로만 호출(`/analyze`, `/extract_keyword`). 모델 가중치는 로컬에 없다 |
| PaddleOCR | 특약사항 OCR. `backend-ai/ocr.py`에서 로컬로 실행(외부 API 아님) |
| HuggingFace embedding/reranker | 임베딩 `jhgan/ko-sroberta-multitask`, 리랭커 `Dongjin-kr/ko-reranker`. 둘 다 CPU에서 로컬 추론(`server.py` lifespan에서 사전 로드) |

---

## 3. Development Priorities

**P0**
- 기존 웹 서비스 정상 동작
- backend-main 안정화
- backend-ai 안정화
- OCR → RAG → LLM 전체 파이프라인 검증

**P1**
- RunPod 실제 연결 검증
- 오류 처리
- 테스트
- Docker production 구성

**P2**
- UI/UX 개선
- 성능 개선
- 코드 정리
- 배포 안정화

**현재 작업 범위에서 제외**
- mobile 앱 (현재 Expo 보일러플레이트 수준, 실제 서비스 화면 없음)
- 소셜 로그인 (Prisma 스키마 주석에 향후 `SocialAccount`로 확장 예정이라고만 명시됨)
- 전자계약
- 요청하지 않은 신규 기능

---

## 4. Coding Rules

1. 기존 아키텍처를 최대한 유지한다.
2. 작업 전에 관련 코드를 먼저 읽는다.
3. 요청하지 않은 대규모 리팩터링을 하지 않는다.
4. 기존 API 인터페이스를 임의로 변경하지 않는다.
5. 필요한 파일만 수정한다.
6. API Key, Secret, Token을 코드에 하드코딩하지 않는다.
7. 새로운 dependency 추가를 최소화한다.
8. 기존 코드 스타일을 따른다.
9. 불필요한 abstraction을 만들지 않는다.
10. 기존 기능 regression을 최소화한다.

---

## 5. Agent Workflow

Claude Code와 Codex가 동시에 같은 파일을 수정하지 않도록 한다. 작업을 시작하기 전 다른 에이전트가 같은 파일/영역을 이미 건드리고 있는지(`git status`, 진행 중인 브랜치/커밋) 먼저 확인한다.

기본 작업 흐름:

```
분석 → 구현 → 테스트 → 독립 코드 리뷰 → 수정 → 최종 테스트 → Git commit
```

- 한 에이전트가 구현했다면 가능하면 다른 에이전트가 리뷰한다.
- 리뷰 담당 에이전트는 구현 의도를 다시 설명하지 말고, 실제 코드가 요구사항과 기존 아키텍처를 지키는지만 검증한다.
- 동일 파일에 대한 동시 수정 충돌이 의심되면 먼저 사용자에게 알리고 진행한다.

---

## 6. Before Editing

코드 수정 전에 반드시 다음을 확인한다.

- 관련 파일 확인
- `git diff` / `git status` 확인 (다른 에이전트나 사용자의 미완성 작업이 남아있지 않은지)
- 기존 구현 확인 (동일/유사 기능이 이미 있는지)
- 영향 범위 확인 (`web` / `backend-main` / `backend-ai` 중 어디까지 퍼지는 변경인지)

큰 설계 변경이 필요하면 바로 수정하지 않고 먼저 설명한다.

---

## 7. After Editing

작업 완료 후 반드시 다음을 보고한다.

- 변경 파일 목록
- 변경 이유
- 실행한 테스트
- 테스트 결과
- 남아있는 문제

가능하면 실제 build/test 명령을 실행한다. 단, 이 저장소에는 현재 자동화된 unit/integration 테스트가 없다(`backend-ai-sub`의 스크립트는 수동 실행용). 테스트가 없는 영역은 "테스트 없음 — 수동 확인 필요"로 명시하고, 임의로 "검증 완료"라고 단정하지 않는다.

---

## 8. Git Rules

- main에서 무분별한 대규모 변경 금지
- unrelated change를 하나의 작업에 섞지 않는다.
- secret이나 `.env`를 commit하지 않는다.
- node_modules, Python venv, 모델 파일 등을 commit하지 않는다 (`.gitignore`에 이미 `node_modules/`, `venv/`, `.venv/`, `my_vector_db/`, `*.pt`, `*.safetensors` 등이 정의되어 있으니 이를 따른다).
- 사용자가 요청하지 않은 git push를 하지 않는다.
- destructive git command(`reset --hard`, `push --force`, `checkout --` 등)를 임의로 실행하지 않는다.

---

## 9. Service Verification

실제 `package.json`, `docker-compose.yml`, Python 설정 기준. 문서에 적힌 명령보다 이쪽을 우선한다. 환경변수는 저장소 루트 `.env` 하나만 사용한다(`.env.example`을 복사).

**PostgreSQL**
- 디렉터리: `backend-main/`
- 실행: `docker compose up -d` (포트 5432)
- 확인: `docker compose ps`에서 healthy 상태, 또는 backend-main의 `/api/health` 응답에서 `"database": "connected"`

**backend-main**
- 디렉터리: `backend-main/`
- 설치: `npm install` → `npm run prisma:generate` → `npm run prisma:migrate`
- 실행: `npm run dev` (포트 4000, 필수 env: `DATABASE_URL`, `JWT_SECRET`)
- 확인: 콘솔에 `✓ PostgreSQL 연결 성공` 로그, `GET /api/health` → `{"status":"ok","database":"connected"}`

**backend-ai**
- 디렉터리: `backend-ai/`
- 설치: `pip install -r requirements.txt`
- 실행: `uvicorn server:app --host 0.0.0.0 --port 8000 --reload` (`main.py`는 서비스 경로 아님)
- 확인: 콘솔에 `AI 서버 준비 완료` 로그, `GET /api/ai/health` → `{"status":"ok","rag_loaded":true}`

**web**
- 디렉터리: `web/`
- 설치: `npm install`
- 실행: `npm run dev` (포트 5173, `/api`→4000, `/api/ai`→8000 프록시)
- 확인: `http://localhost:5173` 접속 후 메인 페이지 렌더링, 로그인/커뮤니티/분석 흐름에서 네트워크 요청이 정상 프록시되는지 확인

권장 기동 순서: PostgreSQL → backend-main → backend-ai → (선택: RunPod Pod) → web.

---

## 10. Source of Truth

정보가 충돌할 경우 아래 우선순위를 따른다.

1. 실제 실행 코드
2. 설정 파일 / `package.json` / `docker-compose.yml`
3. `docs/ARCHITECTURE.md`
4. `docs/DATA_FLOW.md`
5. `docs/ERD.md`
6. `README.md`

루트 `README.md`, 루트 `package.json`, 루트 `docker-compose.yml`은 예전 구조(단일 `backend/` 폴더, 포트 3000)를 설명하고 있어 현재 코드(`backend-main`/`backend-ai` 분리, 포트 4000/8000)와 맞지 않는다. 따라서 README는 절대적인 기준으로 사용하지 않으며, 위 우선순위대로 실제 코드와 `docs/` 문서를 우선한다.
