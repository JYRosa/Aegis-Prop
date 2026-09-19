"""
Aegis-Prop AI 분석 서버
PaddleOCR → RAG → LLM 파이프라인을 FastAPI 엔드포인트로 제공합니다.

실행: uvicorn server:app --host 0.0.0.0 --port 8000 --reload
"""

import html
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
_PRECEDENT_DATA_PATH = Path(__file__).resolve().parent / "detailed_prec_data.json"
_RAG_CONTEXT_LIMIT = 1000
_EXCLUDED_LEASE_DOMAIN_PATTERN = re.compile(
    r"상가건물\s*임대차\s*보호법|상가\s*임대차"
)


def _is_excluded_lease_domain(text: str) -> bool:
    """명백한 상가 임대차 전용 법령/판례 텍스트인지 확인합니다(주택 임대차 분석 오염 방지)."""
    if not text:
        return False
    return bool(_EXCLUDED_LEASE_DOMAIN_PATTERN.search(text))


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
        base_compressor=DebugCrossEncoderReranker(model=reranker, top_n=3),
        base_retriever=ensemble,
    )

    rag["compression"] = compression
    rag["ensemble"] = ensemble
    rag["reranker"] = reranker
    rag["precedent_details"] = _load_precedent_details()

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
RAG_DEBUG = os.getenv("RAG_DEBUG", "").lower() in {"1", "true", "yes", "on"}
LAW_API_DEBUG = os.getenv("LAW_API_DEBUG", "").lower() in {"1", "true", "yes", "on"}


# ── 내부 함수 ──────────────────────────────────────────

class DebugCrossEncoderReranker(CrossEncoderReranker):
    """기존 reranking 결과를 유지하며 개발용 score만 기록합니다."""

    def compress_documents(self, documents, query, callbacks=None):
        scores = self.model.score(
            [(query, document.page_content) for document in documents]
        )
        ranked = sorted(
            zip(documents, scores),
            key=lambda item: item[1],
            reverse=True,
        )

        if RAG_DEBUG:
            for rank, (document, score) in enumerate(ranked, start=1):
                title = str(document.metadata.get("사건명") or "제목 없음")
                title = re.sub(r"[\r\n\t]+", " ", title)[:120]
                logger.info(
                    "[RAG DEBUG] rank=%d score=%.6f selected=%s title=%s",
                    rank,
                    float(score),
                    rank <= self.top_n,
                    title,
                )

        return [document for document, _ in ranked[: self.top_n]]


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


def _normalize_rag_query(question: str) -> str:
    """법률 쟁점을 찾지 못한 특약을 위한 fallback 검색어를 만듭니다."""
    normalized = re.sub(r"\s+", " ", question).strip()
    normalized = re.sub(
        r"(?:^|\s)(?:\d+[.)]|[①-⑳]|[가나다라마바사아자차카타파하][.)])\s*",
        " ", normalized,
    )
    stopwords = {
        "특약", "특약사항", "본", "해당", "경우", "사항", "대하여", "따라",
        "그리고", "또는", "및", "등", "것", "한다", "된다",
    }
    particles = (
        "에게서", "으로부터", "에게", "에서", "으로", "부터", "까지", "처럼",
        "보다", "은", "는", "이", "가", "을", "를", "의", "에", "로", "와",
        "과", "도", "만",
    )
    endings = (
        "하여야한다", "해야한다", "하기로한다", "하기로", "받는다", "한다", "된다",
    )
    keywords = []
    seen = set()
    for token in re.findall(r"[가-힣A-Za-z0-9]+", normalized):
        compact = token
        for ending in endings:
            if compact.endswith(ending) and len(compact) > len(ending) + 1:
                compact = compact[: -len(ending)]
                break
        for particle in particles:
            if compact.endswith(particle) and len(compact) > len(particle) + 1:
                compact = compact[: -len(particle)]
                break
        if len(compact) < 2 or compact in stopwords or compact in seen:
            continue
        seen.add(compact)
        keywords.append(compact)
    return " ".join(keywords) or normalized or question


def _split_special_terms(special_terms: str) -> list[str]:
    """번호가 붙은 특약을 분리하고, 실패하면 원문 하나를 반환합니다."""
    source = special_terms.strip()
    if not source:
        return []
    marker_pattern = re.compile(
        r"(?<!\S)(?:\d{1,2}[.)]|[①-⑳]|[가나다라마바사아자차카타파하][.)])\s*"
    )
    markers = list(marker_pattern.finditer(source))
    if len(markers) < 2:
        return [source]
    prefix = source[: markers[0].start()].strip()
    clauses = []
    for index, marker in enumerate(markers):
        end = markers[index + 1].start() if index + 1 < len(markers) else len(source)
        clause = source[marker.end() : end].strip()
        if index == 0 and prefix and not re.fullmatch(
            r"(?:특약|특약사항|특약 사항)[:：]?", prefix
        ):
            clause = f"{prefix} {clause}".strip()
        if clause:
            clauses.append(clause)
    return clauses or [source]


def _extract_legal_issue_queries(clause: str) -> list[dict]:
    """임대차 특약 표현을 재사용 가능한 법률 쟁점 검색어로 분류합니다."""
    compact = re.sub(r"[^가-힣A-Za-z0-9]", "", clause)
    issues = []
    seen = set()

    def has_any(*terms: str) -> bool:
        return any(term in compact for term in terms)

    def add(label: str, query: str, priority: int) -> None:
        if label not in seen:
            seen.add(label)
            issues.append({"label": label, "query": query, "priority": priority})

    has_damage = has_any("원상회복", "훼손", "파손", "못질", "복구", "변상")
    has_wear = has_any("자연적마모", "자연마모", "통상손모", "통상마모")
    if has_any("원상회복") or (has_damage and has_wear):
        add("임대차 원상회복", "임대차 원상회복", 30)
    if has_damage and has_wear:
        add("원상회복과 통상손모", "임대차 원상회복 통상손모", 8)
    if has_any("손해배상", "배상", "변상"):
        add("손해배상", "임대차 손해배상 변상", 29)

    rent_arrears = has_any("차임", "월세", "임대료") and has_any("연체", "미납")
    if rent_arrears:
        add("차임 연체", "차임 연체", 23)
    contract_termination = has_any("계약해지", "해지할", "해지하", "해지할수")
    if contract_termination:
        add("임대차 계약해지", "임대차 계약해지", 20)
    if rent_arrears and contract_termination:
        add("차임 연체 계약해지", "차임 연체 계약해지", 5)

    eviction = has_any(
        "명도", "퇴거", "목적물인도", "주택인도", "건물인도",
        "인도하", "인도받", "인도의무",
    )
    if eviction:
        add("임대차 명도", "임대차 명도", 22)
    belongings = has_any("집기", "짐", "물품", "가재도구", "소지품")
    disposal = has_any("폐기", "처분", "버리")
    if belongings and disposal:
        add("임차인 물품 폐기", "임차인 물품 폐기", 21)
    if eviction and belongings and disposal:
        add("명도와 임차인 물품 폐기", "명도 임차인 물품 폐기", 6)
    if has_any("임대조건", "조건변경", "차임인상", "임대료인상", "월세인상", "보증금인상"):
        add("임대조건 변경", "임대차 조건 변경", 31)

    waiver = (
        has_any("민형사", "민사", "형사")
        and has_any("이의", "권리", "청구")
        and has_any("포기", "제기하지", "청구하지", "않기")
    )
    if waiver:
        add("민형사상 이의제기 포기", "민형사상 이의제기 포기", 15)
    if has_any("갱신", "자동갱신", "묵시적갱신"):
        add("임대차 갱신", "임대차 갱신", 26)
    if has_any("중도해지", "중도해약", "만료전해지", "만료전계약해지", "기간만료전"):
        add("임대차 중도해지", "임대차 중도해지", 27)
    if has_any("임차승계") or (
        has_any("새로운임차인", "신규임차인", "후임임차인")
        and has_any("구하", "주선", "승계")
    ):
        add("임차승계", "임대차 임차승계", 32)
    if has_any("중개보수", "중개수수료", "중개비"):
        add("중개보수", "임대차 중개보수", 42)

    cleaning_fee = has_any("청소비", "청소비용")
    if cleaning_fee:
        add("청소비", "임대차 청소비", 45)
    deposit = has_any("보증금", "반환보증금")
    deposit_return = deposit and has_any("반환", "돌려", "지급")
    deposit_deduction = deposit and has_any("공제", "제하", "차감", "빼")
    if deposit_return:
        add("보증금 반환", "임대차 보증금 반환", 25)
    if deposit_deduction:
        add("보증금 공제", "임대차 보증금 공제", 24)
    if cleaning_fee and deposit_deduction:
        add("보증금 청소비 공제", "보증금 청소비 공제", 7)

    if has_any("반려동물", "애완동물"):
        add("반려동물", "임대차 반려동물", 70)
    if has_any("실내흡연", "흡연"):
        add("실내흡연", "임대차 실내흡연", 72)
    if has_any("관리비", "공용관리비"):
        add("관리비", "임대차 관리비", 50)
    if has_any("공과금", "전기요금", "가스요금", "수도요금"):
        add("공과금", "임대차 공과금", 52)
    if has_any("주택임대차계약신고", "임대차계약신고"):
        add("주택임대차계약 신고", "주택임대차계약 신고", 35)
    if has_any("쓰레기", "분리수거") and has_any("배출", "처리"):
        add("쓰레기 배출", "임대차 쓰레기 배출", 80)
    if belongings and has_any("반환"):
        add("임대차 목적물 반환", "임대차 목적물 반환", 28)
    return sorted(issues, key=lambda issue: issue["priority"])


def _detect_strong_signals(clause: str) -> list[str]:
    """단일 주제 키워드가 아니라, 실제 텍스트 조합으로만 성립하는 위험 신호를 감지합니다.

    RAG/law 쿼리에 쓰이는 _extract_legal_issue_queries의 label과는 별개의
    candidate 판정 전용 신호이며, 두 함수는 서로 독립적으로 동작합니다.
    """
    compact = re.sub(r"[^가-힣A-Za-z0-9]", "", clause)

    def has_any(*terms: str) -> bool:
        return any(term in compact for term in terms)

    signals: list[str] = []

    belongings = has_any("집기", "짐", "물품", "가재도구", "소지품")
    disposal = has_any("폐기", "처분", "버리")
    if belongings and disposal:
        signals.append("물품_임의처분")

    waiver = (
        has_any("민형사", "민사", "형사")
        and has_any("이의", "권리", "청구")
        and has_any("포기", "제기하지", "청구하지", "않기")
    )
    if waiver:
        signals.append("이의제기_포기")

    eviction = has_any(
        "명도", "퇴거", "목적물인도", "주택인도", "건물인도",
        "인도하", "인도받", "인도의무",
    )
    self_help = has_any("직접", "임의로", "자력으로", "제3자", "일방적으로")
    if eviction and self_help:
        signals.append("자력명도")

    forced_succession = has_any("임차승계") or (
        has_any("새로운임차인", "신규임차인", "후임임차인")
        and has_any("구하", "주선", "승계")
    )
    if forced_succession:
        signals.append("강제_임차승계")

    termination = has_any(
        "계약해지", "해지할", "해지하", "해지할수",
        "중도해지", "중도해약",
    )
    cost_rent = has_any("월차임", "차임", "월세")
    cost_brokerage = has_any("중개보수", "중개수수료", "중개비")
    cost_cleaning = has_any("청소비", "청소비용")
    if termination and sum([cost_rent, cost_brokerage, cost_cleaning]) >= 2:
        signals.append("중도해지_복수비용전가")

    condition_change = has_any(
        "임대조건", "조건변경", "차임인상", "임대료인상", "월세인상", "보증금인상"
    )
    landlord_discretion = has_any(
        "임대인판단", "임대인재량", "임대인이정하는", "임대인뜻대로", "임대인의판단"
    )
    if condition_change and landlord_discretion:
        signals.append("일방적_조건변경")

    broad_scope = has_any("모든", "전부", "일체")
    damages = has_any("손해배상", "배상", "변상")
    if broad_scope and damages:
        signals.append("광범위_손해배상")

    deposit_deduction = has_any("보증금", "반환보증금") and has_any(
        "공제", "제하", "차감", "빼"
    )
    flat_amount = has_any(
        "무조건", "일률적으로", "정액", "전액", "실제비용과관계없이"
    )
    if deposit_deduction and flat_amount:
        signals.append("보증금_정액공제")

    broad_waiver = has_any("소송", "이의", "청구", "권리") and has_any(
        "포기", "하지않기로", "할수없다"
    )
    if broad_waiver:
        signals.append("권리행사_포기")

    return signals


def _select_candidate_clauses(clauses: list[str]) -> list[tuple[int, str]]:
    """STRONG 위험 신호 조합이 있는 특약만 (원래 번호, 원문)으로 선택합니다.

    반려동물/청소비/손해배상 단독 언급처럼 흔한 주제 키워드 하나만으로는
    candidate가 되지 않으며, 최소 2개 이상의 텍스트 요소가 결합된 경우만
    _detect_strong_signals가 신호를 반환합니다.
    """
    selected: list[tuple[int, str]] = []
    for index, clause in enumerate(clauses, start=1):
        if _detect_strong_signals(clause):
            selected.append((index, clause))
    return selected


_EVIDENCE_PATTERNS: dict[str, re.Pattern] = {
    "물품_임의처분": re.compile(
        r"(?:집기|짐|물품|가재도구|소지품)[\s\S]{0,15}?(?:폐기|처분|버리\S*)"
    ),
    "이의제기_포기": re.compile(
        r"(?:민\s*[.·]?\s*형사|민사|형사)[\s\S]{0,15}?"
        r"(?:포기|제기하지\s*않\S*|청구하지\s*않\S*)"
    ),
    "자력명도": re.compile(
        r"(?:직접|임의로|자력으로|제3자|일방적으로)[\s\S]{0,15}?(?:명도|퇴거|인도)\S*"
        r"|(?:명도|퇴거|인도)\S*[\s\S]{0,15}?(?:직접|임의로|자력으로|제3자|일방적으로)\S*"
    ),
    "강제_임차승계": re.compile(
        r"(?:새로운\s*임차인|신규\s*임차인|후임\s*임차인)[\s\S]{0,15}?(?:구하|주선|승계)\S*"
        r"|임차승계"
    ),
    "중도해지_복수비용전가": re.compile(
        r"(?:월\s*차임|차임|월세)[\s\S]{0,25}?(?:중개보수|중개수수료|청소비)"
        r"|(?:중개보수|중개수수료)[\s\S]{0,15}?청소비"
    ),
    "일방적_조건변경": re.compile(
        r"임대인\s*(?:판단|재량)[\s\S]{0,15}?(?:임대조건|조건\S*)"
        r"|(?:임대조건|조건\S*)[\s\S]{0,15}?임대인\s*(?:판단|재량)"
    ),
    "광범위_손해배상": re.compile(
        r"(?:모든|전부|일체)[\s\S]{0,15}?(?:손해배상|배상|변상)\S*"
    ),
    "보증금_정액공제": re.compile(
        r"(?:무조건|일률적으로|정액|전액)[\s\S]{0,15}?(?:공제|제하\S*|차감\S*)"
        r"|보증금[\s\S]{0,20}?(?:무조건|일률적으로|정액|전액)"
    ),
    "권리행사_포기": re.compile(
        r"(?:소송|이의|청구|권리)[\s\S]{0,15}?(?:포기|하지\s*않기로|할\s*수\s*없다)"
    ),
}
_RECOMMENDATION_SCOPE_PHRASES = {
    "물품_임의처분": (
        "임차인 물품을 임대인이 임의로 폐기·처분할 수 있게 하는 부분은 "
        "삭제하거나 적법한 절차 이후로 제한"
    ),
    "이의제기_포기": "임차인이 이의 또는 권리 행사를 포기하도록 하는 부분은 삭제",
    "권리행사_포기": "임차인이 이의 또는 권리 행사를 포기하도록 하는 부분은 삭제",
    "자력명도": (
        "임대인이 법적 절차 없이 직접 명도할 수 있도록 하는 부분은 "
        "삭제하거나 적법한 절차에 따르도록 제한"
    ),
    "강제_임차승계": (
        "임차인이 반드시 새로운 임차인을 구해야 하는 의무는 "
        "삭제하거나 협조 범위로 제한"
    ),
    "중도해지_복수비용전가": (
        "중도해지 시 임차인에게 부과되는 복수 비용 항목은 "
        "실제 부담 범위가 명확하도록 축소·제한"
    ),
    "일방적_조건변경": (
        "임대인 판단만으로 임대조건을 변경할 수 있는 부분은 "
        "삭제하거나 상호 합의가 필요한 범위로 제한"
    ),
    "광범위_손해배상": (
        "'모든/일체' 등 광범위한 비용·손해배상 책임은 "
        "실제 발생한 손해 범위로 제한"
    ),
    "보증금_정액공제": (
        "실제 비용과 무관한 정액·일률 공제는 실제 발생 비용을 기준으로 제한"
    ),
}
_STRONG_SIGNAL_JUDGMENT_PHRASES = {
    "물품_임의처분": "임차인 물품의 처분 범위를 넓게 정하고 있습니다.",
    "이의제기_포기": "임차인의 이의 또는 권리 행사 가능성을 제한합니다.",
    "권리행사_포기": "임차인의 이의 또는 권리 행사 가능성을 제한합니다.",
    "자력명도": "임대인이 직접 명도할 수 있는 범위를 두고 있습니다.",
    "강제_임차승계": (
        "중도해지 과정에서 새 임차인을 구해야 하는 책임을 임차인에게 두고 있습니다."
    ),
    "중도해지_복수비용전가": (
        "중도해지 과정에서 여러 비용을 임차인에게 부담시키고 있습니다."
    ),
    "일방적_조건변경": (
        "임대인 판단에 따라 임대조건이 변경될 수 있도록 하고 있습니다."
    ),
    "광범위_손해배상": "임차인의 비용·손해 책임 범위를 넓게 정하고 있습니다.",
    "보증금_정액공제": "실제 비용과 무관한 보증금 공제 범위를 두고 있습니다.",
}
_ANALYSIS_SECTION_KEYS = {
    "위험도": "risk",
    "판단 근거": "judgment",
    "관련 법률 및 판례": "law",
    "관련 법령 및 판례": "law",
    "수정 권고사항": "recommendation",
}
_ANALYSIS_SECTION_HEADER_RE = re.compile(
    r"(?m)^[ \t]*\[(?P<header>위험도|판단 근거|관련 법률 및 판례|"
    r"관련 법령 및 판례|수정 권고사항)"
    r"(?P<bracket_detail>[ \t]*:[ \t]*[^\]\r\n]+)?\]"
    r"[ \t]*(?P<trailing>[^\r\n]*)"
)
_FALLBACK_ALL_JUDGMENT = (
    "자동 규칙으로 확인된 강한 위험 신호가 없습니다. "
    "계약서 원문과 관련 법률 정보를 함께 확인하세요."
)
_FALLBACK_ALL_RECOMMENDATION = (
    "자동 규칙 기준으로 필수 수정이 필요한 강한 위험 신호는 확인되지 않았습니다."
)
_MAX_EVIDENCE_HINTS_PER_CLAUSE = 4
_MAX_EVIDENCE_HINT_LENGTH = 30


def _extract_evidence_hints(clause: str) -> list[str]:
    """발동된 STRONG 신호별로 원문에서 실제 매칭된 짧은 구간만 추출합니다.

    label을 그대로 노출하지 않고 정규식으로 원문의 부분 문자열만 인용하므로,
    LLM이 새로 만들어내는 문구가 아니라 항상 clause 원문에 존재하는 텍스트입니다.
    """
    matched_hints: list[str] = []
    seen: set[str] = set()
    for signal in _detect_strong_signals(clause):
        pattern = _EVIDENCE_PATTERNS.get(signal)
        if pattern is None:
            continue
        match = pattern.search(clause)
        if not match:
            continue
        hint = re.sub(r"\s+", " ", match.group(0)).strip()[:_MAX_EVIDENCE_HINT_LENGTH]
        if hint and hint not in seen:
            seen.add(hint)
            matched_hints.append(hint)

    hints: list[str] = []
    for hint in sorted(matched_hints, key=len, reverse=True):
        if any(hint in selected for selected in hints):
            continue
        hints.append(hint)
        if len(hints) >= _MAX_EVIDENCE_HINTS_PER_CLAUSE:
            break
    return hints


def _build_structured_clause(
    numbered_clauses: list[tuple[int, str]], total: int
) -> str:
    """선택된 특약 원문을 원래 번호를 보존한 채 RunPod 입력으로 구성합니다."""
    selected_numbers = [number for number, _ in numbered_clauses]
    if len(numbered_clauses) < total:
        header = (
            f"[분석 대상 특약] 전체 {total}건 중 검토 대상 "
            f"{len(numbered_clauses)}건 (특약 {', '.join(str(n) for n in selected_numbers)})"
        )
    else:
        header = "[분석 대상 특약]"
    parts = [header]
    for number, clause in numbered_clauses:
        block = [f"[특약 {number}]", f"원문: {clause}"]
        hints = _extract_evidence_hints(clause)
        if hints:
            block.append("원문 확인 근거:")
            block.extend(f'- "{hint}"' for hint in hints)
        parts.append("\n".join(block))
    parts.append(
        "각 특약은 해당 번호의 원문만 기준으로 분석하고 "
        "서로 다른 특약의 내용을 결합하지 마세요."
    )
    return "\n\n".join(parts)


def _analysis_section_content(text: str, matches: list, index: int) -> str:
    """괄호 내부·같은 줄·후속 본문에 있는 section 내용을 모두 보존합니다."""
    match = matches[index]
    inline_parts = []
    bracket_detail = match.group("bracket_detail") or ""
    if bracket_detail:
        inline_parts.append(bracket_detail.split(":", 1)[1].strip())
    trailing = (match.group("trailing") or "").strip()
    if trailing:
        inline_parts.append(trailing)

    end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
    body = text[match.end() : end].strip()
    parts = [" ".join(part for part in inline_parts if part)]
    if body:
        parts.append(body)
    return "\n".join(part for part in parts if part).strip()


def _extract_available_analysis_sections(text: str) -> dict[str, str]:
    """인식 가능한 section만 분리하며 원문 내용은 변경하지 않습니다."""
    matches = list(_ANALYSIS_SECTION_HEADER_RE.finditer(text or ""))
    sections: dict[str, str] = {}
    for index, match in enumerate(matches):
        key = _ANALYSIS_SECTION_KEYS[match.group("header")]
        if key not in sections:
            sections[key] = _analysis_section_content(text, matches, index)
    return sections


def _split_analysis_sections(text: str) -> dict[str, str] | None:
    """LLM의 위험도·법률 2-section 응답을 분리하며 기존 4-section도 허용합니다."""
    sections = _extract_available_analysis_sections(text)
    required = ("risk", "law")
    if not all(sections.get(key) for key in required):
        return None
    return {key: sections[key] for key in required}


def _extract_safe_fallback_sections(text: str) -> dict[str, str]:
    """다음 정상 header로 끝 경계가 확인된 risk/law section만 반환합니다."""
    matches = list(_ANALYSIS_SECTION_HEADER_RE.finditer(text or ""))
    safe_sections = {}
    safe_boundaries = {
        ("risk", "judgment"),
        ("risk", "law"),
        ("law", "recommendation"),
    }
    for index, current in enumerate(matches):
        current_key = _ANALYSIS_SECTION_KEYS[current.group("header")]
        following_key = None
        if index + 1 < len(matches):
            following_key = _ANALYSIS_SECTION_KEYS[
                matches[index + 1].group("header")
            ]
        boundary_is_safe = (current_key, following_key) in safe_boundaries
        if current_key == "law" and following_key is None:
            boundary_is_safe = True
        if not boundary_is_safe:
            continue
        content = _analysis_section_content(text, matches, index)
        if content:
            safe_sections[current_key] = content
    return safe_sections


def _build_deterministic_judgment(
    candidates: list[tuple[int, str]],
) -> str:
    """candidate 원문, evidence, STRONG signal만으로 판단 근거를 구성합니다."""
    lines = []
    for number, clause in candidates:
        hints = _extract_evidence_hints(clause)
        descriptions = list(
            dict.fromkeys(
                _STRONG_SIGNAL_JUDGMENT_PHRASES[signal]
                for signal in _detect_strong_signals(clause)
                if signal in _STRONG_SIGNAL_JUDGMENT_PHRASES
            )
        )
        if hints:
            evidence = ", ".join(f'"{hint}"' for hint in hints)
            sentence = f"특약 {number}: 원문에는 {evidence} 내용이 포함되어 있습니다."
        else:
            sentence = f"특약 {number}: 원문에 검토가 필요한 내용이 포함되어 있습니다."
        if descriptions:
            sentence = f"{sentence} {' '.join(descriptions)}"
        lines.append(sentence)
    return "\n".join(lines)


def _build_deterministic_recommendations(
    candidates: list[tuple[int, str]],
) -> str:
    """STRONG signal에 미리 정의된 수정 범위만으로 권고를 구성합니다."""
    lines = []
    for number, clause in candidates:
        scopes = list(
            dict.fromkeys(
                _RECOMMENDATION_SCOPE_PHRASES[signal]
                for signal in _detect_strong_signals(clause)
                if signal in _RECOMMENDATION_SCOPE_PHRASES
            )
        )
        if scopes:
            recommendation = ". ".join(scope.rstrip(".") for scope in scopes) + "."
        else:
            recommendation = "원문에 명시된 위험 요소의 범위를 명확히 제한하세요."
        lines.append(f"특약 {number}: {recommendation}")
    return "\n".join(lines)


def _assemble_analysis(
    llm_text: str,
    candidates: list[tuple[int, str]],
    fallback_all: bool = False,
) -> str:
    """LLM의 위험도·법률 section과 deterministic 판단·권고를 조립합니다."""
    sections = _split_analysis_sections(llm_text)
    if sections is not None:
        status = "ok"
        risk = sections["risk"]
        law = sections["law"]
    else:
        status = "fallback"
        available = _extract_safe_fallback_sections(llm_text)
        risk = available.get("risk") or "분석 결과 검토가 필요한 특약이 확인되었습니다."
        law = (
            available.get("law")
            or "관련 법률 및 판례 정보는 현재 분석 결과에서 확인하지 못했습니다."
        )
    logger.info("ANALYSIS_ASSEMBLY=%s", status)
    no_strong_signals = fallback_all and not any(
        _detect_strong_signals(clause) for _, clause in candidates
    )
    if no_strong_signals:
        judgment = _FALLBACK_ALL_JUDGMENT
        recommendations = _FALLBACK_ALL_RECOMMENDATION
    else:
        judgment = _build_deterministic_judgment(candidates)
        recommendations = _build_deterministic_recommendations(candidates)
    return (
        f"[위험도]\n{risk}\n\n"
        f"[판단 근거]\n{judgment}\n\n"
        f"[관련 법률 및 판례]\n{law}\n\n"
        f"[수정 권고사항]\n{recommendations}"
    )


def _build_rag_queries(clauses: list[str]) -> list[str]:
    """특약별 법률 쟁점을 우선하고 미탐지 특약만 정규화 query를 사용합니다."""
    queries = []
    seen_queries = set()
    seen_labels = set()
    for clause in clauses:
        issues = _extract_legal_issue_queries(clause)
        clause_queries = [issue["query"] for issue in issues]
        if not clause_queries:
            fallback = _normalize_rag_query(clause).strip()
            clause_queries = [fallback] if fallback else []
        for issue in issues:
            seen_labels.add(issue["label"])
        for query in clause_queries:
            if query not in seen_queries:
                seen_queries.add(query)
                queries.append(query)
    if RAG_DEBUG:
        logger.info(
            "[RAG DEBUG] clause_count=%d issue_count=%d",
            len(clauses), len(seen_labels),
        )
        for label in sorted(seen_labels):
            logger.info("[RAG DEBUG] issue=%s", label)
    return queries


def _build_law_queries(clauses: list[str], limit: int = 3) -> list[str]:
    """탐지된 법률 쟁점을 구체성 우선순위로 정렬해 API query를 선택합니다."""
    candidates = {}
    order = 0
    for clause in clauses:
        for issue in _extract_legal_issue_queries(clause):
            query = issue["query"]
            if query not in candidates:
                candidates[query] = {**issue, "order": order}
                order += 1
    selected = sorted(
        candidates.values(),
        key=lambda issue: (issue["priority"], issue["order"]),
    )[:limit]
    if LAW_API_DEBUG:
        logger.info("[LAW API DEBUG] query_count=%d", len(selected))
        for issue in selected:
            logger.info("[LAW API DEBUG] query_label=%s", issue["label"])
    return [issue["query"] for issue in selected]

def _load_precedent_details() -> dict[str, dict]:
    """Chroma page_content와 동일한 문자열로 구조화 원본 판례를 연결합니다."""
    try:
        records = json.loads(_PRECEDENT_DATA_PATH.read_text(encoding="utf-8"))
        details = {}
        for record in records:
            if not isinstance(record, dict):
                continue
            summary = str(record.get("판결요지", ""))
            if not summary or summary == "None":
                summary = str(record.get("판시사항", ""))
            if not summary or summary == "None":
                summary = str(record.get("판례내용", ""))
            page_content = f"사건명: {record.get('사건명', '')}\n내용: {summary}"
            details[page_content] = record
        return details
    except Exception as exc:
        logger.warning("구조화 판례 데이터 로드 실패: %s", type(exc).__name__)
        return {}


def _clean_precedent_text(value) -> str:
    """HTML 표식과 반복 공백만 제거하고 판례 원문 표현은 유지합니다."""
    if value is None or str(value).strip() in {"", "None"}:
        return ""
    text = re.sub(r"<br\s*/?>", "\n", str(value), flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text)
    lines = [re.sub(r"\s+", " ", line).strip() for line in text.splitlines()]
    return "\n".join(line for line in lines if line)


def _select_relevant_precedent_text(value, queries: list[str]) -> str:
    """판례내용에서 이유 부분과 검색 쟁점이 나타나는 원문 구간을 우선합니다."""
    text = _clean_precedent_text(value)
    if not text:
        return ""

    reason_match = re.search(
        r"(?:^|\n)\s*(?:판결\s*이유|이\s*유)\s*(?:[:：]|\n|$)",
        text,
    )
    if reason_match:
        text = text[reason_match.end() :].strip()
    else:
        procedural_prefixes = (
            "사건명", "당사자", "원고", "피고", "소송대리인", "변호사",
            "변론종결", "주문", "소송비용", "가집행", "청구취지", "상고취지",
        )
        text = "\n".join(
            line for line in text.splitlines()
            if not line.lstrip().startswith(procedural_prefixes)
        ).strip()

    segments = [
        segment.strip()
        for segment in re.split(r"(?<=[.!?])\s+|\n+", text)
        if segment.strip()
    ]
    query_tokens = {
        token
        for query in queries
        for token in re.findall(r"[가-힣A-Za-z0-9]{2,}", query)
        if token not in {"임대차", "임대인", "임차인", "계약"}
    }
    scored = [
        (sum(token in segment for token in query_tokens), index, segment)
        for index, segment in enumerate(segments)
    ]
    relevant = sorted(
        (item for item in scored if item[0] > 0),
        key=lambda item: (-item[0], item[1]),
    )[:3]
    if relevant:
        return " ".join(segment for _, _, segment in sorted(relevant, key=lambda item: item[1]))
    return text


def _format_precedent_fields(
    heading: str,
    title: str,
    record: dict,
    fallback_text: str,
    queries: list[str],
) -> str:
    """실제 존재하는 판단 필드를 우선순위에 따라 label과 함께 구성합니다."""
    lines = [heading]
    clean_title = _clean_precedent_text(title)
    if clean_title:
        lines.append(f"사건명: {clean_title}")

    preferred = (
        ("판시사항", "판시사항"),
        ("판결요지", "판결요지"),
        ("참조조문", "참조조문"),
    )
    has_decision_field = False
    for key, label in preferred:
        value = _clean_precedent_text(record.get(key))
        if value:
            lines.append(f"{label}: {value}")
            if key in {"판시사항", "판결요지"}:
                has_decision_field = True

    if not has_decision_field:
        related = _select_relevant_precedent_text(fallback_text, queries)
        if related:
            lines.append(f"관련 판단 내용: {related}")
    return "\n".join(lines)


def _format_local_precedent(
    document: Document,
    queries: list[str],
    index: int,
) -> str:
    metadata = document.metadata or {}
    record = rag.get("precedent_details", {}).get(document.page_content, {})
    return _format_precedent_fields(
        heading=f"[참고 판례 {index}]",
        title=str(metadata.get("사건명") or record.get("사건명") or ""),
        record=record,
        fallback_text=str(record.get("판례내용") or document.page_content),
        queries=queries,
    )


def _build_rag_context(docs: list[Document], candidates: dict) -> str:
    """선택 순위를 유지하며 전체 1,000자를 판례별로 균등 배분합니다."""
    separator = "\n\n"
    available = _RAG_CONTEXT_LIMIT - len(separator) * max(0, len(docs) - 1)
    per_document = max(1, available // len(docs))
    parts = []
    for index, document in enumerate(docs, start=1):
        entry = candidates.get(_document_identity(document), {})
        formatted = _format_local_precedent(
            document,
            entry.get("queries", []),
            index,
        )
        parts.append(formatted[:per_document].rstrip())
    return separator.join(parts)[:_RAG_CONTEXT_LIMIT]

def _document_identity(document: Document) -> tuple:
    metadata = document.metadata or {}
    return (
        metadata.get("판례일련번호"),
        metadata.get("사건명"),
        metadata.get("선고일자"),
        document.page_content,
    )


def _rerank_document_candidates(entries: list[dict], limit: int) -> list[Document]:
    """각 문서가 검색된 특약 query 중 최고 score로 전체 후보를 정렬합니다."""
    pairs = []
    pair_indexes = []
    for index, entry in enumerate(entries):
        for query in entry["queries"]:
            pairs.append((query, entry["document"].page_content))
            pair_indexes.append(index)

    if not pairs:
        return []

    scores = rag["reranker"].score(pairs)
    best_scores = [float("-inf")] * len(entries)
    for index, score in zip(pair_indexes, scores):
        best_scores[index] = max(best_scores[index], float(score))

    ranked = sorted(
        zip(entries, best_scores),
        key=lambda item: item[1],
        reverse=True,
    )
    if RAG_DEBUG:
        for rank, (entry, score) in enumerate(ranked, start=1):
            document = entry["document"]
            title = str(document.metadata.get("사건명") or "제목 없음")
            title = re.sub(r"[\r\n\t]+", " ", title)[:120]
            logger.info(
                "[RAG DEBUG] rank=%d score=%.6f selected=%s title=%s",
                rank,
                score,
                rank <= limit,
                title,
            )

    return [entry["document"] for entry, _ in ranked[:limit]]


def _retrieve(queries: list[str] | str) -> str | None:
    """특약별 후보 검색 후 중복 제거와 전체 reranking을 수행합니다."""
    if isinstance(queries, str):
        queries = [queries]
    queries = list(dict.fromkeys(query for query in queries if query))
    if not queries:
        return None

    candidates = {}
    for query in queries:
        try:
            docs = rag["ensemble"].invoke(query)
        except Exception as exc:
            logger.warning("특약별 RAG 후보 검색 실패: %s", type(exc).__name__)
            continue
        for document in docs:
            if _is_excluded_lease_domain(document.page_content):
                continue
            key = _document_identity(document)
            entry = candidates.setdefault(
                key,
                {"document": document, "queries": []},
            )
            if query not in entry["queries"]:
                entry["queries"].append(query)

    if not candidates:
        return None

    entries = list(candidates.values())
    try:
        docs = _rerank_document_candidates(entries, limit=3)
    except Exception as exc:
        logger.warning("RAG 통합 리랭킹 실패: %s", type(exc).__name__)
        docs = [entry["document"] for entry in entries[:3]]

    if not docs:
        return None
    return _build_rag_context(docs, candidates)


def _fetch_live_precedent(keywords: list[str] | str) -> str | None:
    """짧은 쟁점 query의 목록 후보를 reranking한 뒤 판례 상세를 조회합니다."""
    if not API_KEY:
        return None
    if isinstance(keywords, str):
        keywords = [keywords]
    keywords = list(dict.fromkeys(keyword for keyword in keywords if keyword))[:3]
    if not keywords:
        return None

    search_endpoint = "https://www.law.go.kr/DRF/lawSearch.do"
    candidate_entries = {}
    for keyword in keywords:
        search_params = {
            "OC": API_KEY,
            "target": "prec",
            "type": "XML",
            "query": keyword,
            "search": 2,
            "display": 3,
        }
        try:
            resp = requests.get(search_endpoint, params=search_params, timeout=10)
            if LAW_API_DEBUG:
                logger.info(
                    "[LAW API DEBUG] stage=list status=%s content_type=%s bytes=%d",
                    resp.status_code,
                    resp.headers.get("Content-Type", ""),
                    len(resp.content),
                )
            resp.raise_for_status()
            if not resp.content:
                raise ValueError("empty response body")
            data = xmltodict.parse(resp.content)
            if LAW_API_DEBUG:
                logger.info(
                    "[LAW API DEBUG] stage=list parsed_top_keys=%s",
                    sorted(str(key) for key in data.keys()),
                )
        except Exception as exc:
            logger.warning("판례 목록 API 오류: %s", type(exc).__name__)
            continue

        prec_search_exists = "PrecSearch" in data
        prec_search = data.get("PrecSearch")
        if LAW_API_DEBUG:
            prec_search_keys = (
                sorted(str(key) for key in prec_search.keys())
                if isinstance(prec_search, dict)
                else []
            )
            logger.info(
                "[LAW API DEBUG] stage=list prec_search_exists=%s "
                "prec_search_type=%s prec_search_keys=%s",
                prec_search_exists,
                type(prec_search).__name__,
                prec_search_keys,
            )
        if not isinstance(prec_search, dict):
            if LAW_API_DEBUG:
                logger.info("[LAW API DEBUG] stage=list skip=missing_prec_search")
            continue

        prec = prec_search.get("prec")
        if LAW_API_DEBUG:
            logger.info(
                "[LAW API DEBUG] stage=list prec_type=%s",
                type(prec).__name__,
            )
        if prec is None:
            if LAW_API_DEBUG:
                logger.info("[LAW API DEBUG] stage=list skip=missing_prec")
            continue

        if isinstance(prec, dict):
            candidates = [prec]
        elif isinstance(prec, list):
            if LAW_API_DEBUG:
                logger.info(
                    "[LAW API DEBUG] stage=list prec_count=%d",
                    len(prec),
                )
            candidates = [item for item in prec if isinstance(item, dict)]
            if not candidates:
                if LAW_API_DEBUG:
                    logger.info("[LAW API DEBUG] stage=list skip=empty_prec_list")
                continue
        else:
            if LAW_API_DEBUG:
                logger.info("[LAW API DEBUG] stage=list skip=invalid_prec_type")
            continue

        first_candidate = candidates[0]
        if LAW_API_DEBUG:
            logger.info(
                "[LAW API DEBUG] stage=list first_prec_keys=%s has_prec_id=%s",
                sorted(str(key) for key in first_candidate.keys()),
                "판례일련번호" in first_candidate,
            )

        found_id = False
        for candidate in candidates:
            prec_id = candidate.get("판례일련번호")
            if prec_id is None or not str(prec_id).strip():
                continue
            found_id = True
            identity = str(prec_id)
            title = str(candidate.get("사건명") or "")
            selection_text = " ".join(
                str(candidate.get(field) or "")
                for field in ("사건명", "사건종류명", "판결유형")
            ).strip()
            entry = candidate_entries.setdefault(
                identity,
                {
                    "document": Document(
                        page_content=selection_text,
                        metadata={"판례일련번호": identity, "사건명": title},
                    ),
                    "queries": [],
                },
            )
            if keyword not in entry["queries"]:
                entry["queries"].append(keyword)
        if not found_id and LAW_API_DEBUG:
            logger.info("[LAW API DEBUG] stage=list skip=missing_prec_id")

    if not candidate_entries:
        return None

    entries = list(candidate_entries.values())
    try:
        selected = _rerank_document_candidates(entries, limit=1)
    except Exception as exc:
        logger.warning("실시간 판례 리랭킹 실패: %s", type(exc).__name__)
        selected = [entries[0]["document"]]
    if not selected:
        return None
    prec_id = selected[0].metadata.get("판례일련번호")
    if not prec_id:
        return None

    detail_endpoint = "https://www.law.go.kr/DRF/lawService.do"
    detail_params = {
        "OC": API_KEY,
        "target": "prec",
        "ID": prec_id,
        "type": "XML",
    }
    try:
        detail_resp = requests.get(
            detail_endpoint,
            params=detail_params,
            timeout=10,
        )
        if LAW_API_DEBUG:
            logger.info(
                "[LAW API DEBUG] stage=detail status=%s content_type=%s bytes=%d",
                detail_resp.status_code,
                detail_resp.headers.get("Content-Type", ""),
                len(detail_resp.content),
            )
        detail_resp.raise_for_status()
        if not detail_resp.content:
            raise ValueError("empty response body")
        detail_data = xmltodict.parse(detail_resp.content)
    except Exception as exc:
        logger.warning("판례 상세 API 오류: %s", type(exc).__name__)
        return None

    detail = detail_data.get("PrecService") or detail_data.get("PrecDetail")
    if not isinstance(detail, dict):
        return None
    domain_check_text = " ".join(
        str(detail.get(field) or "")
        for field in ("사건명", "참조조문", "판시사항", "판결요지")
    )
    if _is_excluded_lease_domain(domain_check_text):
        return None
    return _format_precedent_fields(
        heading="[국가법령정보 참고 판례]",
        title=str(detail.get("사건명") or ""),
        record=detail,
        fallback_text=str(detail.get("판례내용") or ""),
        queries=keywords,
    )[:_RAG_CONTEXT_LIMIT]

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

    # 3) 특약 분리, candidate 선별, 검색 query 생성
    stage_started = time.perf_counter()
    clauses = _split_special_terms(query_text)
    candidates = _select_candidate_clauses(clauses)
    fallback_all = not candidates
    if fallback_all:
        candidates = list(enumerate(clauses, start=1))
    candidate_texts = [clause for _, clause in candidates]
    logger.info(
        "CANDIDATE_CLAUSES=%s TOTAL=%d FALLBACK_ALL=%s",
        [number for number, _ in candidates],
        len(clauses),
        fallback_all,
    )
    rag_queries = _build_rag_queries(candidate_texts)
    law_queries = _build_law_queries(candidate_texts, limit=3)
    structured_clause = _build_structured_clause(candidates, total=len(clauses))
    keyword_elapsed = time.perf_counter() - stage_started

    # 4) 특약별 RAG 판례 검색
    stage_started = time.perf_counter()
    rag_context = _retrieve(rag_queries)
    rag_retrieval = time.perf_counter() - stage_started

    # 5) 국가법령정보센터 실시간 판례 (보조)
    stage_started = time.perf_counter()
    live_prec = _fetch_live_precedent(law_queries)
    law_api = time.perf_counter() - stage_started

    # 6) LLM 분석
    combined_context = "\n\n".join(filter(None, [rag_context, live_prec]))
    logger.info("LLM 분석 요청 중 (컨텍스트 %d자)...", len(combined_context))
    stage_started = time.perf_counter()
    analysis, llm_server = _analyze_llm(combined_context or None, structured_clause)
    llm_wall = time.perf_counter() - stage_started
    if analysis.startswith("LLM 서버 연결 오류"):
        raise HTTPException(502, analysis)
    analysis = _assemble_analysis(
        analysis,
        candidates,
        fallback_all=fallback_all,
    )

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
