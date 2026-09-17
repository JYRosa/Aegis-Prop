# backend-ai-sub — AI 파이프라인 테스트 도구

`backend-ai/venv` 가상환경을 공유합니다. **OCR 테스트는 AI 서버를 켜지 않습니다.**

## OCR만 테스트 (`test_ocr.py`)

계약서 인식 → 특약 추출 → 전처리까지만 실행합니다. FastAPI, RAG, RunPod을 쓰지 않습니다.

```bash
cd backend-ai-sub
..\backend-ai\venv\Scripts\python.exe test_ocr.py
```

경로를 붙여넣으면 결과가 터미널과 `ocr_last_result.txt`에 저장됩니다. Windows 콘솔에서 한글이 깨져도 이 파일을 에디터로 보면 됩니다.

```bash
..\backend-ai\venv\Scripts\python.exe test_ocr.py 계약서.jpg
..\backend-ai\venv\Scripts\python.exe test_ocr.py 폴더경로
..\backend-ai\venv\Scripts\python.exe test_ocr.py --self-test
```

## RAG-LLM 테스트 (`test_rag.py`)

이미 추출된 특약 텍스트를 직접 넣고 분석만 확인합니다. (벡터 DB 로딩 필요, OCR 없음)

```bash
cd backend-ai-sub
..\backend-ai\venv\Scripts\python.exe test_rag.py
```
