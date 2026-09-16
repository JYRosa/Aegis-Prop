# backend-ai-sub — RAG-LLM 테스트 도구

터미널에서 특약사항을 직접 입력하고 RAG → LLM 분석 결과를 확인하는 테스트 도구입니다.

## 실행 방법

```bash
cd backend-ai-sub
..\backend-ai\venv\Scripts\python.exe test_rag.py
```

## 동작 흐름

1. 특약사항 텍스트 입력
2. RunPod AI → 검색 키워드 추출
3. 벡터 DB (ChromaDB) + BM25 하이브리드 검색 → 리랭커 정밀 채점
4. 국가법령정보센터 API 실시간 판례 검색 (보조)
5. RunPod LLM → 독소조항 분석 결과 출력

## 의존성

`backend-ai/venv` 가상환경을 공유합니다. 별도 설치 불필요.
벡터 DB는 `backend-ai/my_vector_db`를 참조합니다.
