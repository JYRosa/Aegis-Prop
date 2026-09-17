import sys
import os
import gc
import re
from pathlib import Path
import requests
import xmltodict
import torch
torch.set_num_threads(4)
from dotenv import load_dotenv
from langchain_core.documents import Document
from langchain_community.vectorstores import Chroma
from langchain_huggingface import HuggingFaceEmbeddings
from langchain.retrievers import ContextualCompressionRetriever
from langchain.retrievers.document_compressors import CrossEncoderReranker
from langchain_community.cross_encoders import HuggingFaceCrossEncoder
from langchain.retrievers import EnsembleRetriever
from langchain_community.retrievers import BM25Retriever

# ==========================================
# 1. 설정 및 로드
# ==========================================
load_dotenv(Path(__file__).resolve().parents[1] / ".env")
API_KEY = os.getenv("LSC_API_KEY")
RUNPOD_BASE = os.getenv("RUNPOD_URL", "https://c5h5x6slt2t4ed-8000.proxy.runpod.net").rstrip("/")
RUNPOD_URL = f"{RUNPOD_BASE}/analyze"
RUNPOD_API_KEY = os.getenv("RUNPOD_API_KEY", "")

def _runpod_headers():
    headers = {"Content-Type": "application/json"}
    if RUNPOD_API_KEY:
        headers["Authorization"] = f"Bearer {RUNPOD_API_KEY}"
    return headers

# ==========================================
# 2. [검색 인프라 초기화]
# ==========================================
print("🔍 검색 엔진 및 DB 로딩 중...")
embeddings = HuggingFaceEmbeddings(model_name="jhgan/ko-sroberta-multitask", model_kwargs={'device': 'cpu'})
vectorstore = Chroma(persist_directory="./my_vector_db", collection_name="korean_law_precedents", embedding_function=embeddings)

# 💡 1. 1차 검색량(식사량) 조절: k=10 -> k=5 로 축소 (리랭커 과식 방지)
base_retriever = vectorstore.as_retriever(search_kwargs={"k": 5})
db_data = vectorstore.get()
all_docs = [Document(page_content=txt, metadata=meta) for txt, meta in zip(db_data['documents'], db_data['metadatas'])]
bm25_retriever = BM25Retriever.from_documents(all_docs)
bm25_retriever.k = 5

ensemble_retriever = EnsembleRetriever(retrievers=[bm25_retriever, base_retriever], weights=[0.5, 0.5])

# 💡 2. 리랭커 모델 교체: 무거운 bge-m3 대신, 가볍고 빠른 한국어 전용 모델 탑재
reranker = HuggingFaceCrossEncoder(
    model_name="Dongjin-kr/ko-reranker", # 속도는 3배 빠르고 한국어 법률 문맥도 잘 잡습니다.
    model_kwargs={'device': 'cpu'}
)
compression_retriever = ContextualCompressionRetriever(base_compressor=CrossEncoderReranker(model=reranker, top_n=3), base_retriever=ensemble_retriever)

# ==========================================
# 3. [함수: RunPod 키워드 추출 요청 (Agentic RAG)]
# ==========================================
def get_keyword_from_runpod(question):
    """RunPod AI에게 질문을 던져서 검색용 핵심 키워드만 받아오는 함수"""
    keyword_url = f"{RUNPOD_BASE}/extract_keyword"
    try:
        res = requests.post(
            keyword_url,
            json={"question": question},
            headers=_runpod_headers(),
            timeout=15,
        )
        if res.status_code == 404:
            return question
        res.raise_for_status()
        return res.json().get("keyword", question)
    except Exception as e:
        print(f"⚠️ 키워드 추출 통신 실패 (원본 질문으로 대체합니다): {e}")
        return question

# ==========================================
# 4. [함수: 국가법령정보센터 API]
# ==========================================
def fetch_live_precedent(keyword):
    try:
        search_url = f"https://www.law.go.kr/DRF/lawSearch.do?OC={API_KEY}&target=prec&type=XML&query={keyword}"
        response = requests.get(search_url)
        data = xmltodict.parse(response.text)
        if 'PrecSearch' in data and 'prec' in data['PrecSearch']:
            prec_id = data['PrecSearch']['prec'][0].get('판례일련번호')
            detail_res = requests.get(f"https://www.law.go.kr/DRF/lawService.do?OC={API_KEY}&target=prec&ID={prec_id}&type=XML")
            detail = xmltodict.parse(detail_res.text).get('PrecDetail', {})
            summary = detail.get('판결요지') or detail.get('판결이유', '요지 없음')
            return f"사건명: {detail.get('사건명')}\n판결요지: {re.sub(r'<[^>]+>', '', str(summary))[:1000]}"
    except Exception as e:
        print(f"[API 에러] {e}")
    return None

# ==========================================
# 5. [함수: RunPod 정밀 분석 요청]
# ==========================================
def analyze_with_runpod(context, clause):
    try:
        if not RUNPOD_API_KEY:
            return "서버 연결 오류: RUNPOD_API_KEY가 없습니다. 레포 루트 .env 에 키를 넣어 주세요."
        response = requests.post(
            RUNPOD_URL,
            json={"clause": clause, "law": context or None},
            headers=_runpod_headers(),
            timeout=120,
        )
        if response.status_code == 401:
            return "서버 연결 오류: RunPod API 키가 없거나 잘못되었습니다. (401)"
        response.raise_for_status()
        data = response.json()
        return data.get("analysis") or data.get("answer") or data.get("result") or str(data)
    except Exception as e:
        return f"서버 연결 오류: {e}"

# ==========================================
# 6. [메인 실행 루프]
# ==========================================
if __name__ == "__main__":
    print("\n" + "="*50)
    print("🚀 [DokOut RAG 시스템] 로딩 완료! (Agentic 모드 활성화)")
    print("="*50 + "\n")
    
    while True:
        question = input("\n🤔 부동산 계약서 조항이나 질문을 입력하세요 (q: 종료): ")
        if question.lower() in ['q', 'quit', 'exit']: 
            print("프로그램을 종료합니다. 수고하셨습니다!")
            break
        if not question.strip(): continue

        # --- [1단계: 지능형 키워드 추출] ---
        print("\n🤖 1단계: DokOut AI에게 최적의 검색 키워드 추출 요청 중...")
        smart_keyword = get_keyword_from_runpod(question)
        print(f"✅ AI가 뽑아낸 검색어: [{smart_keyword}]")

        # --- [2단계: 최적화된 검색어로 로컬 판례 검색] ---
        print("🔍 2단계: 최적화된 검색어로 로컬 판례 검색 중... (리랭커 가동 🚀)")
        
        try:
            # 💡 핵심 수정: 일반 앙상블 검색기 대신, 리랭커가 장착된 compression_retriever를 쏩니다!
            # 내부적으로 앙상블(20개) -> 리랭커 정밀 채점 -> 상위 3개(top_n)만 정제해서 가져옵니다.
            docs = compression_retriever.invoke(smart_keyword) 
        except Exception as e:
            # 혹시라도 로컬 PC의 CPU가 버티지 못하고 뻗으면, 재빨리 일반 검색기로 대체하는 안전장치
            print(f"⚠️ 리랭커 처리 지연 및 에러 (일반 하이브리드 검색으로 대체): {e}")
            docs = ensemble_retriever.invoke(smart_keyword)
        
        if docs:
            raw_context = "\n\n".join([doc.page_content for doc in docs])
            # 리랭커가 이미 가장 영양가 있는 핵심 판례 3개만 골라냈기 때문에,
            # 굳이 1500자로 싹둑 자를 필요 없이 여유 있게 가져가도 됩니다.
            context = raw_context[:1000] 
            print(f"✅ 로컬 검색 및 리랭킹 완료 (보낼 텍스트 크기: {len(context)}자)")
        else:
            context = None

        # --- [3단계: 최종 정밀 분석] ---
        print("🤖 3단계: DokOut AI 정밀 분석 중...")
        # 분석을 요청할 때는 '키워드'가 아닌 '원본 질문'을 보내야 AI가 문맥을 100% 이해합니다!
        final_answer = analyze_with_runpod(context, question) 
        
        print("\n=== DokOut 최종 분석 결과 ===\n")
        print(final_answer)
        print("-" * 50)