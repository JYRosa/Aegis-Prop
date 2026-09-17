"""
RAG-LLM 파이프라인 터미널 테스트 도구.
특약사항을 직접 입력하면 RAG 판례 검색 → LLM 분석 결과를 출력합니다.

실행: ..\backend-ai\venv\Scripts\python.exe test_rag.py
"""

import sys
import os
import re
from pathlib import Path

import requests
import torch
import xmltodict
from dotenv import load_dotenv
from langchain_core.documents import Document
from langchain_community.vectorstores import Chroma
from langchain_huggingface import HuggingFaceEmbeddings
from langchain.retrievers import ContextualCompressionRetriever
from langchain.retrievers.document_compressors import CrossEncoderReranker
from langchain_community.cross_encoders import HuggingFaceCrossEncoder
from langchain.retrievers import EnsembleRetriever
from langchain_community.retrievers import BM25Retriever

torch.set_num_threads(4)
load_dotenv(Path(__file__).resolve().parents[1] / ".env")

AI_DIR = os.path.join(os.path.dirname(__file__), "..", "backend-ai")
VECTOR_DB_PATH = os.path.join(AI_DIR, "my_vector_db")
API_KEY = os.getenv("LSC_API_KEY")
RUNPOD_URL = os.getenv("RUNPOD_URL", "http://149.36.0.4:37103/analyze")


# ==========================================
# 1. 검색 인프라 초기화
# ==========================================
def init_rag():
    print("🔍 검색 엔진 및 벡터 DB 로딩 중...")

    embeddings = HuggingFaceEmbeddings(
        model_name="jhgan/ko-sroberta-multitask",
        model_kwargs={"device": "cpu"},
    )
    vectorstore = Chroma(
        persist_directory=VECTOR_DB_PATH,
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

    return compression, ensemble


# ==========================================
# 2. 키워드 추출 (RunPod)
# ==========================================
def get_keyword(question):
    url = RUNPOD_URL.replace("/analyze", "/extract_keyword")
    try:
        res = requests.post(url, json={"question": question}, timeout=15)
        return res.json().get("keyword", question)
    except Exception as e:
        print(f"  ⚠️ 키워드 추출 실패 (원본 사용): {e}")
        return question


# ==========================================
# 3. 국가법령정보센터 API
# ==========================================
def fetch_live_precedent(keyword):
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
    except Exception as e:
        print(f"  ⚠️ 판례 API 에러: {e}")
    return None


# ==========================================
# 4. RunPod LLM 분석
# ==========================================
def analyze_llm(context, clause):
    try:
        resp = requests.post(
            RUNPOD_URL,
            json={"context": context or "", "clause": clause},
            timeout=120,
        )
        return resp.json().get("answer", "분석 결과를 받지 못했습니다.")
    except Exception as e:
        return f"LLM 서버 연결 오류: {e}"


# ==========================================
# 5. 메인 테스트 루프
# ==========================================
def main():
    compression_retriever, ensemble_retriever = init_rag()

    print("\n" + "=" * 56)
    print("  RAG-LLM 특약사항 분석 테스트 도구")
    print("  특약사항을 입력하면 판례 검색 → LLM 분석을 수행합니다.")
    print("=" * 56)

    while True:
        print("\n" + "-" * 56)
        clause = input("📝 특약사항을 입력하세요 (q: 종료):\n> ").strip()
        if clause.lower() in ("q", "quit", "exit"):
            print("테스트를 종료합니다.")
            break
        if not clause:
            continue

        # [1단계] 키워드 추출
        print("\n🤖 1단계: 검색 키워드 추출 중...")
        keyword = get_keyword(clause)
        print(f"  ✅ 추출된 키워드: [{keyword}]")

        # [2단계] RAG 판례 검색
        print("🔍 2단계: 관련 판례 검색 중 (리랭커 적용)...")
        try:
            docs = compression_retriever.invoke(keyword)
        except Exception as e:
            print(f"  ⚠️ 리랭커 에러, 앙상블 검색으로 대체: {e}")
            docs = ensemble_retriever.invoke(keyword)

        if docs:
            rag_context = "\n\n".join(d.page_content for d in docs)[:1000]
            print(f"  ✅ 판례 {len(docs)}건 검색 완료 ({len(rag_context)}자)")
            print("\n  --- 검색된 판례 요약 ---")
            for i, doc in enumerate(docs, 1):
                preview = doc.page_content[:120].replace("\n", " ")
                print(f"  [{i}] {preview}...")
        else:
            rag_context = None
            print("  ⚠️ 관련 판례를 찾지 못했습니다.")

        # [2-1단계] 국가법령정보센터 실시간 판례
        live_prec = fetch_live_precedent(keyword)
        if live_prec:
            print(f"\n  --- 국가법령정보센터 판례 ---")
            print(f"  {live_prec[:200]}...")

        # [3단계] LLM 분석
        combined = "\n\n".join(filter(None, [rag_context, live_prec]))
        print(f"\n🤖 3단계: LLM 정밀 분석 중 (컨텍스트 {len(combined)}자)...")
        result = analyze_llm(combined or None, clause)

        print("\n" + "=" * 56)
        print("  📋 분석 결과")
        print("=" * 56)
        print(result)
        print("=" * 56)


if __name__ == "__main__":
    main()
