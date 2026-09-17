"""
Aegis-Prop AI 분석 서버
PaddleOCR → RAG → LLM 파이프라인을 FastAPI 엔드포인트로 제공합니다.

실행: uvicorn server:app --host 0.0.0.0 --port 8000 --reload
"""

import os
import re
import logging
from contextlib import asynccontextmanager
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
        model_kwargs={"device": "cpu"},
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
RUNPOD_URL = os.getenv("RUNPOD_URL", "http://149.36.0.4:37103/analyze")


# ── 내부 함수 ──────────────────────────────────────────

def _get_keyword(question: str) -> str:
    """RunPod AI 키워드 추출."""
    url = RUNPOD_URL.replace("/analyze", "/extract_keyword")
    try:
        res = requests.post(url, json={"question": question}, timeout=15)
        return res.json().get("keyword", question)
    except Exception as exc:
        logger.warning("키워드 추출 실패 (원본 사용): %s", exc)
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
        logger.warning("판례 API 에러: %s", exc)
    return None


def _analyze_llm(context: str | None, clause: str) -> str:
    """RunPod LLM 정밀 분석."""
    try:
        resp = requests.post(
            RUNPOD_URL,
            json={"context": context or "", "clause": clause},
            timeout=120,
        )
        return resp.json().get("answer", "분석 결과를 받지 못했습니다.")
    except Exception as exc:
        return f"LLM 서버 연결 오류: {exc}"


# ── 엔드포인트 ──────────────────────────────────────────

@app.post("/api/ai/analyze")
async def analyze_contract(files: list[UploadFile] = File(...)):
    """
    계약서 이미지 업로드 → PaddleOCR → 특약사항 추출 → RAG → LLM 분석.
    """
    if not files:
        raise HTTPException(400, "이미지 파일을 1개 이상 업로드해 주세요.")

    # 1) 이미지 읽기
    images = []
    for f in files:
        if not f.content_type or not f.content_type.startswith("image/"):
            raise HTTPException(400, f"이미지 파일만 업로드 가능합니다: {f.filename}")
        images.append(await f.read())

    # 2) PaddleOCR 텍스트 추출
    logger.info("OCR 처리 중 (%d장)...", len(images))
    try:
        ocr_result = process_images(images)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    full_text = ocr_result["full_text"]
    special_terms = ocr_result["special_terms"]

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
    keyword = _get_keyword(query_text)
    logger.info("검색 키워드: %s", keyword[:80])

    # 4) RAG 판례 검색
    rag_context = _retrieve(keyword)

    # 5) 국가법령정보센터 실시간 판례 (보조)
    live_prec = _fetch_live_precedent(keyword)

    # 6) LLM 분석
    combined_context = "\n\n".join(filter(None, [rag_context, live_prec]))
    logger.info("LLM 분석 요청 중 (컨텍스트 %d자)...", len(combined_context))
    analysis = _analyze_llm(combined_context or None, query_text)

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
