"""
Aegis-Prop AI 분석 서버
PaddleOCR → RAG → LLM 파이프라인을 FastAPI 엔드포인트로 제공합니다.

실행: uvicorn server:app --host 0.0.0.0 --port 8000 --reload
"""

import json
import logging
import os
import re
import threading
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

import requests
import torch
import xmltodict
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from langchain.retrievers import ContextualCompressionRetriever, EnsembleRetriever
from langchain.retrievers.document_compressors import CrossEncoderReranker
from langchain_community.cross_encoders import HuggingFaceCrossEncoder
from langchain_community.retrievers import BM25Retriever
from langchain_community.vectorstores import Chroma
from langchain_core.documents import Document
from langchain_huggingface import HuggingFaceEmbeddings

from ocr import get_ocr, process_images

torch.set_num_threads(4)
load_dotenv(Path(__file__).resolve().parents[1] / ".env")

logger = logging.getLogger("aegis-ai")
logging.basicConfig(level=logging.INFO)

# -- 글로벌 인프라 (lifespan 에서 초기화) --
rag = {}
_TIMING_LOG_PATH = (
    Path(__file__).resolve().parent / "performance_logs" / "analysis_timings.json"
)
_TIMING_LOG_LOCK = threading.Lock()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """서버 시작 시 검색 인프라 · OCR 모델을 미리 로드합니다."""
    logger.info("검색 엔진 및 DB 로딩 중...")

    embeddings = HuggingFaceEmbeddings(
        model_name="jhgan/ko-sroberta-multitask",
        model_kwargs={"device": "cpu"},
    )
    vectorstore = Chroma(
        persist_directory="./my_vector_db",
        collection_name="korean_law_precedents",
        embedding_function=embeddings,
    )

    base_retriever = vectorstore.as_retriever(search_kwargs={"k": 5})
    db_data = vectorstore.get()
    all_docs = [
        Document(page_content=txt, metadata=meta)
        for txt, meta in zip(db_data["documents"], db_data["metadatas"])
    ]
    bm25 = BM25Retriever.from_documents(all_docs)
    bm25.k = 5

    ensemble = EnsembleRetriever(
        retrievers=[bm25, base_retriever], weights=[0.5, 0.5]
    )

    reranker = HuggingFaceCrossEncoder(
        model_name="Dongjin-kr/ko-reranker",
        model_kwargs={"device": RERANKER_DEVICE},
    )
    compression = ContextualCompressionRetriever(
        base_compressor=CrossEncoderReranker(model=reranker, top_n=3),
        base_retriever=ensemble,
    )

    rag["compression"] = compression
    rag["ensemble"] = ensemble

    try:
        get_ocr()
        logger.info("OCR 모델 로드 완료")
    except Exception as exc:
        logger.warning("OCR 사전 로드 실패 (첫 요청 시 재시도): %s", exc)

    logger.info("AI 서버 준비 완료")
    yield
    rag.clear()


app = FastAPI(title="Aegis-Prop AI", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# -- 설정 --
API_KEY = os.getenv("LSC_API_KEY")
RUNPOD_BASE = os.getenv("RUNPOD_URL", "").rstrip("/")
RUNPOD_ANALYZE_URL = f"{RUNPOD_BASE}/analyze" if RUNPOD_BASE else None
RUNPOD_API_KEY = os.getenv("RUNPOD_API_KEY", "")
RERANKER_DEVICE = os.getenv("RERANKER_DEVICE", "cpu")


# ── 내부 함수 ──────────────────────────────────────────

def _save_analysis_timings(
    timings: dict[str, float | None],
    input_info: dict,
    ocr_detail: dict[str, float],
    paddle_predict_per_image: list[dict],
    ocr_unaccounted: float,
) -> None:
    """분석 단계별 시간을 로컬 JSON 파일에 누적합니다."""
    try:
        with _TIMING_LOG_LOCK:
            _TIMING_LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
            if _TIMING_LOG_PATH.exists():
                content = _TIMING_LOG_PATH.read_text(encoding="utf-8")
                payload = json.loads(content) if content.strip() else {"runs": []}
            else:
                payload = {"runs": []}

            runs = payload["runs"]
            if not isinstance(runs, list):
                raise ValueError("timing log의 runs가 배열이 아닙니다.")

            next_run = runs[-1]["run"] + 1 if runs else 1
            if -0.001 < ocr_unaccounted < 0:
                ocr_unaccounted = 0.0
            runs.append(
                {
                    "run": next_run,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "input": input_info,
                    "timings": {
                        name: round(value, 3) if value is not None else None
                        for name, value in timings.items()
                    },
                    "ocr_detail": {
                        name: round(value, 3) for name, value in ocr_detail.items()
                    },
                    "paddle_predict_per_image": [
                        {
                            "index": item["index"],
                            "seconds": round(item["seconds"], 3),
                        }
                        for item in paddle_predict_per_image
                    ],
                    "ocr_unaccounted": round(ocr_unaccounted, 3),
                }
            )
            with _TIMING_LOG_PATH.open("w", encoding="utf-8") as file:
                json.dump(payload, file, ensure_ascii=False, indent=2)
                file.write("\n")
    except Exception as exc:
        logger.warning("성능 측정 로그 저장 실패: %s", exc)


def _get_keyword(question: str) -> str:
    """프록시 키워드 추출 엔드포인트가 없으므로 특약 원문을 사용합니다."""
    return question


def _retrieve(query: str) -> str | None:
    """RAG 검색: 리랭커 → 앙상블 fallback."""
    try:
        docs = rag["compression"].invoke(query)
    except Exception:
        docs = rag["ensemble"].invoke(query)

    if not docs:
        return None
    raw = "\n\n".join(d.page_content for d in docs)
    return raw[:1000]


def _fetch_live_precedent(keyword: str) -> str | None:
    """국가법령정보센터 API 판례 검색."""
    if not API_KEY:
        return None
    try:
        search_url = (
            f"https://www.law.go.kr/DRF/lawSearch.do"
            f"?OC={API_KEY}&target=prec&type=XML&query={keyword}"
        )
        resp = requests.get(search_url, timeout=10)
        data = xmltodict.parse(resp.text)
        if "PrecSearch" in data and "prec" in data["PrecSearch"]:
            prec = data["PrecSearch"]["prec"]
            if isinstance(prec, list):
                prec = prec[0]
            prec_id = prec.get("판례일련번호")
            detail_resp = requests.get(
                f"https://www.law.go.kr/DRF/lawService.do"
                f"?OC={API_KEY}&target=prec&ID={prec_id}&type=XML",
                timeout=10,
            )
            detail = xmltodict.parse(detail_resp.text).get("PrecDetail", {})
            summary = detail.get("판결요지") or detail.get("판결이유", "요지 없음")
            return (
                f"사건명: {detail.get('사건명')}\n"
                f"판결요지: {re.sub(r'<[^>]+>', '', str(summary))[:1000]}"
            )
    except Exception as exc:
        logger.warning("판례 API 에러: %s", type(exc).__name__)
    return None


def _analyze_llm(context: str | None, clause: str) -> tuple[str, float | None]:
    """RunPod LLM 정밀 분석."""
    if not RUNPOD_ANALYZE_URL:
        return "LLM 서버 연결 오류: RUNPOD_URL이 설정되지 않았습니다.", None
    if not RUNPOD_API_KEY:
        return "LLM 서버 연결 오류: RUNPOD_API_KEY가 설정되지 않았습니다.", None
    try:
        resp = requests.post(
            RUNPOD_ANALYZE_URL,
            json={"law": context or "", "clause": clause},
            headers={"Authorization": f"Bearer {RUNPOD_API_KEY}"},
            timeout=120,
        )
        resp.raise_for_status()
        data = resp.json()
        analysis = (
            data.get("analysis")
            or data.get("answer")
            or data.get("result")
            or "분석 결과를 받지 못했습니다."
        )
        elapsed_sec = data.get("elapsed_sec")
        if not isinstance(elapsed_sec, (int, float)) or isinstance(elapsed_sec, bool):
            elapsed_sec = None
        return analysis, elapsed_sec
    except Exception as exc:
        logger.warning("LLM 분석 요청 실패: %s", type(exc).__name__)
        return "LLM 서버 연결 오류", None


# ── 엔드포인트 ──────────────────────────────────────────

@app.post("/api/ai/analyze")
async def analyze_contract(files: list[UploadFile] = File(...)):
    """
    계약서 이미지 업로드 → PaddleOCR → 특약사항 추출 → RAG → LLM 분석.
    """
    total_started = time.perf_counter()

    if not files:
        raise HTTPException(400, "이미지 파일을 1개 이상 업로드해 주세요.")

    # 1) 이미지 읽기
    stage_started = time.perf_counter()
    images = []
    input_files = []
    for f in files:
        if not f.content_type or not f.content_type.startswith("image/"):
            raise HTTPException(400, f"이미지 파일만 업로드 가능합니다: {f.filename}")
        image_bytes = await f.read()
        images.append(image_bytes)
        input_files.append(
            {"file_size_bytes": len(image_bytes)}
        )
    upload_read = time.perf_counter() - stage_started

    # 2) PaddleOCR 텍스트 추출
    logger.info("OCR 처리 중 (%d장)...", len(images))
    stage_started = time.perf_counter()
    try:
        ocr_result = process_images(images)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    ocr = time.perf_counter() - stage_started
    full_text = ocr_result["full_text"]
    special_terms = ocr_result["special_terms"]
    ocr_performance = ocr_result.get("_performance", {})
    ocr_detail = ocr_performance.get("ocr_detail", {})
    paddle_predict_per_image = ocr_performance.get(
        "paddle_predict_per_image", []
    )
    for file_info, dimensions in zip(
        input_files, ocr_performance.get("image_dimensions", [])
    ):
        file_info.update(dimensions)

    if not full_text.strip():
        raise HTTPException(
            422, "이미지에서 텍스트를 인식하지 못했습니다. 더 선명한 이미지를 업로드해 주세요."
        )

    if not special_terms:
        logger.info("OCR 완료 — 전체 %d자, 특약사항 미발견", len(full_text))
        raise HTTPException(
            422,
            "계약서에서 특약사항 영역을 찾지 못했습니다. 특약이 보이는 페이지를 선명하게 올려 주세요.",
        )

    query_text = special_terms
    logger.info(
        "OCR 완료 — 전체 %d자, 특약사항 %d자",
        len(full_text),
        len(special_terms),
    )

    # 3) 키워드 추출
    stage_started = time.perf_counter()
    keyword = _get_keyword(query_text)
    keyword_elapsed = time.perf_counter() - stage_started

    # 4) RAG 판례 검색
    stage_started = time.perf_counter()
    rag_context = _retrieve(keyword)
    rag_retrieval = time.perf_counter() - stage_started

    # 5) 국가법령정보센터 실시간 판례 (보조)
    stage_started = time.perf_counter()
    live_prec = _fetch_live_precedent(keyword)
    law_api = time.perf_counter() - stage_started

    # 6) LLM 분석
    combined_context = "\n\n".join(filter(None, [rag_context, live_prec]))
    logger.info("LLM 분석 요청 중 (컨텍스트 %d자)...", len(combined_context))
    stage_started = time.perf_counter()
    analysis, llm_server = _analyze_llm(combined_context or None, query_text)
    llm_wall = time.perf_counter() - stage_started
    if analysis.startswith("LLM 서버 연결 오류"):
        raise HTTPException(502, analysis)

    total = time.perf_counter() - total_started
    ocr_measured = sum(ocr_detail.values())
    _save_analysis_timings(
        {
            "upload_read": upload_read,
            "ocr": ocr,
            "keyword": keyword_elapsed,
            "rag_retrieval": rag_retrieval,
            "law_api": law_api,
            "llm_wall": llm_wall,
            "llm_server": llm_server,
            "total": total,
        },
        input_info={
            "image_count": len(input_files),
            "files": input_files,
        },
        ocr_detail=ocr_detail,
        paddle_predict_per_image=paddle_predict_per_image,
        ocr_unaccounted=ocr - ocr_measured,
    )

    return {
        "success": True,
        "ocr_text": full_text,
        "special_terms": special_terms,
        "analysis": analysis,
        "rag_context": rag_context[:500] if rag_context else None,
    }


@app.get("/api/ai/health")
async def health():
    return {"status": "ok", "rag_loaded": bool(rag)}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("server:app", host="0.0.0.0", port=8000, reload=True)
