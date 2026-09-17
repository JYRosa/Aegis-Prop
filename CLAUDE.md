# CLAUDE.md

Aegis-Prop 저장소에서 작업하는 Claude Code를 위한 가이드다. 코드를 바꾸기 전에 반드시 읽는다.

## 프로젝트 목적

- Aegis-Prop은 부동산 임대차 계약서의 특약사항을 분석하는 서비스다.
- 계약서 이미지에서 특약사항을 OCR로 추출한다.
- 추출된 특약사항을 RAG를 통해 판례/법령과 비교한다.
- 최종적으로 LLM을 이용해 위험도를 분석하고 수정 권고사항을 제공한다.

## 현재 핵심 구조

| 구성 | 역할 |
|------|------|
| `web` | React + Vite 프론트엔드 (유일하게 완성 단계인 클라이언트) |
| `backend-main` | Node.js + Express + Prisma — 계정/커뮤니티/특약 저장 API |
| `backend-ai` | Python FastAPI — OCR → RAG → LLM 오케스트레이션 |
| `backend-ai-sub` | 개발/테스트용 스크립트 (배포 대상 아님) |
| PostgreSQL | 서비스 데이터 (`users`, `posts`, `comments`, `special_terms`) |
| Chroma | RAG 벡터 데이터 (`backend-ai/my_vector_db`, 컬렉션 `korean_law_precedents`) |
| RunPod | 파인튜닝된 LLM inference (HTTP 프록시, `/analyze`, `/extract_keyword`) |
| PaddleOCR | 특약사항 OCR (`backend-ai/ocr.py`, 로컬 실행) |

상세 아키텍처/데이터 흐름/ERD는 `docs/ARCHITECTURE.md`, `docs/DATA_FLOW.md`, `docs/ERD.md`를 우선 참고한다. 이 세 문서가 실제 코드와 일치하는 최신 기준이다.

## 개발 원칙

1. 기존 아키텍처를 최대한 유지한다.
2. 요청하지 않은 대규모 리팩터링을 하지 않는다.
3. 기능을 구현하기 전에 관련 코드를 먼저 분석한다.
4. 기존 API 인터페이스를 임의로 변경하지 않는다.
5. 환경변수/API Key/Secret을 코드에 하드코딩하지 않는다.
6. 기존 기능을 깨뜨리지 않는다.
7. 작업 범위를 벗어난 파일을 수정하지 않는다.
8. 새로운 라이브러리를 추가하기 전에 기존 라이브러리로 해결 가능한지 확인한다.
9. 불필요한 추상화와 과도한 파일 분리를 피한다.
10. AI가 생성한 티가 나는 과도한 구조나 코드를 피하고 현재 프로젝트 스타일을 따른다.

## 작업 방식

- 작업 시작 전 관련 파일을 확인한다.
- 변경 범위를 먼저 파악한다.
- 구현 후 가능한 경우 테스트/build를 실행한다.
- 오류가 발생하면 원인을 확인하고 수정한다.
- 작업 완료 후 변경한 파일과 변경 이유를 요약한다.
- 중요한 설계 변경이 필요한 경우 임의로 변경하지 말고 먼저 설명한다.

## 현재 개발 우선순위

1. 웹 서비스 완성
2. backend-main 안정화
3. backend-ai 파이프라인 안정화
4. RunPod/RAG/OCR 실제 연동 검증
5. Docker 기반 배포
6. 공모전 제출용 production 환경 안정화

## 현재 우선순위에서 제외

- mobile 앱 구현 (현재 Expo 보일러플레이트 수준, 실제 화면 없음)
- 소셜 로그인 (Prisma 스키마 주석에 향후 `SocialAccount`로 확장 예정이라고만 명시됨)
- 전자계약
- 요구되지 않은 신규 기능

## 프로젝트별 명령어

환경변수는 저장소 루트의 `.env` 파일 **하나만** 사용한다 (`.env.example`을 복사해서 만든다). 각 폴더의 `dev`/`start` 스크립트가 `--env-file=../.env`로 이 루트 `.env`를 직접 참조하므로, 폴더별로 별도 `.env`를 만들 필요가 없다.

**PostgreSQL (backend-main/docker-compose.yml 사용)**
```bash
cd backend-main
docker compose up -d          # PostgreSQL 컨테이너만 기동 (5432)
```

**backend-main (Express + Prisma, 포트 4000)**
```bash
cd backend-main
npm install
npm run prisma:generate       # Prisma Client 생성
npm run prisma:migrate        # 로컬 마이그레이션 적용
npm run dev                   # node --watch, 4000번 포트
```

**backend-ai (FastAPI, 포트 8000)**
```bash
cd backend-ai
pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8000 --reload
```
- 실제 배포/서비스 진입점은 `server.py`다. `main.py`는 터미널 CLI 테스트 전용이며 서비스 경로가 아니다.
- 최초 기동 시 임베딩(`ko-sroberta-multitask`)·리랭커(`ko-reranker`)·PaddleOCR 모델을 로드하므로 콜드 스타트가 느리다.
- 벡터 DB 자체를 새로 구축해야 할 때만 `build_vectordb.py`를 실행한다 (평소 개발 흐름에는 포함되지 않음).

**web (React + Vite, 포트 5173)**
```bash
cd web
npm install
npm run dev                   # /api → 4000, /api/ai → 8000 으로 프록시
npm run build                 # 프로덕션 빌드
```

**backend-ai-sub (수동 검증용, 서비스 구성에 포함 안 됨)**
```bash
cd backend-ai-sub
python test_ocr.py
python test_rag.py
```

## 주의사항 (이 저장소 고유)

- **루트 `README.md`, 루트 `package.json`, 루트 `docker-compose.yml`은 예전 구조(`backend/` 단일 폴더, 포트 3000 등) 기준이라 실제 코드(`backend-main`/`backend-ai` 분리, 포트 4000/8000)와 맞지 않는다.** 실행/배포 명령은 `docs/ARCHITECTURE.md`와 각 폴더의 `package.json`·`docker-compose.yml`(`backend-main/docker-compose.yml`)을 신뢰하고, 루트의 이 세 파일 내용을 그대로 따르지 않는다.
- 계약서 분석 흐름에서 OCR 원문 전체와 LLM 분석 결과는 의도적으로 DB에 저장하지 않는다 (`special_terms` 테이블에는 추출된 특약 텍스트만 저장). 이 설계를 임의로 바꾸지 않는다.
- 특약사항이 OCR에서 발견되지 않으면 `backend-ai`가 422를 반환하고 RAG/LLM을 호출하지 않는다. 이 조기 종료 로직을 없애지 않는다.
- `backend-main`과 `backend-ai`는 별도 프로세스/언어 스택이다. 계정·커뮤니티 로직은 `backend-main`(Node)에, OCR·RAG·LLM 로직은 `backend-ai`(Python)에 유지하고 서로 책임을 섞지 않는다.
- `RUNPOD_URL`, `RUNPOD_API_KEY`, `LSC_API_KEY`, `JWT_SECRET`, `DATABASE_URL` 등은 전부 환경변수로만 다루고, 예시/기본값이 필요하면 `.env.example`에만 반영한다.
- `users` 테이블의 `phone`, `birthDate` 컬럼은 스키마에는 있지만 현재 가입 플로우에서 사용하지 않는다. 이 컬럼을 채우는 기능은 명시적 요청 없이 임의로 구현하지 않는다.
- 자동화 테스트(unit/integration)가 프로젝트 전체에 존재하지 않는다. `backend-ai-sub`의 스크립트는 수동 실행 전용이므로, 코드 변경 후 자동 테스트 결과를 근거로 "검증 완료"라고 말하지 않는다. 가능하면 해당 서버를 직접 기동해 수동으로 확인한다.
- `mobile/`은 유저 목록을 보여주는 템플릿 수준이며 실제 서비스 화면과 무관하다. 명시적 요청 없이 손대지 않는다.
