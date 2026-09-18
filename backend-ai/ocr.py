"""
PaddleOCR 3.x 기반 계약서 특약사항 추출.

이미지 전처리 → 페이지 단위 OCR → 좌표/퍼지 제목으로 특약 구간만 자른 뒤
오탈자 전처리를 적용합니다. RAG에는 정제된 특약만 넘깁니다.
"""

from __future__ import annotations

import io
import logging
import os
import re
import tempfile
import time
from typing import Any

from PIL import Image, ImageOps

logger = logging.getLogger("aegis-ai.ocr")

_ocr_instance = None

MIN_CONF_KEEP = 0.20
MIN_CONF_TITLE = 0.12
MIN_LONG_SIDE = 1600
MAX_LONG_SIDE = 1920

TITLE_MARKERS = [
    "특약사항",
    "특약조항",
    "기타특약",
    "추가약정",
    "특별약정",
]

TITLE_LINE_RE = re.compile(
    r"(특\s*약\s*사\s*항|특\s*약\s*조\s*항|기\s*타\s*특\s*약|"
    r"추\s*가\s*약\s*정|특\s*별\s*약\s*정)"
)

END_LABELS = [
    "서명",
    "날인",
    "서명날인",
    "계약자",
    "임대인",
    "임차인",
    "매도인",
    "매수인",
    "중개업자",
    "개업공인중개사",
    "공인중개사",
    "확인설명",
    "확인설명서",
    "중개대상물",
    "중개대상물확인설명서",
]

# 본문 조사 — 이 뒤에는 특약 조항이므로 종료 라벨이 아님
_PARTICLE_RE = re.compile(
    r"^(임대인|임차인|매도인|매수인|계약자)(은|는|이|가|의|과|와|에게|한테)"
)

GLOSSARY_TERMS = [
    "특약사항",
    "특약조항",
    "특약",
    "보증금",
    "전세보증금",
    "계약금",
    "위약금",
    "원상복구",
    "계약해지",
    "확정일자",
    "대항력",
    "임대인",
    "임차인",
    "매도인",
    "매수인",
    "전세",
    "월세",
    "관리비",
    "연체료",
    "손해배상",
    "중개수수료",
    "개업공인중개사",
    "공인중개사",
]

OCR_CONFUSIONS = {
    "특악사항": "특약사항",
    "특약사함": "특약사항",
    "특약사당": "특약사항",
    "특약사양": "특약사항",
    "특악": "특약",
    "임자인": "임차인",
    "중계업": "중개업",
    "중계사": "중개사",
    "중계수수료": "중개수수료",
    "보증긍": "보증금",
    "보중금": "보증금",
    "보중긍": "보증금",
    "원상북구": "원상복구",
    "원상복규": "원상복구",
    "위약긍": "위약금",
    "계악해지": "계약해지",
    "계악": "계약",
    "전셰": "전세",
    "월셰": "월세",
    "확정일지": "확정일자",
    "대항럭": "대항력",
    "대항역": "대항력",
}

JUNK_CHARS_RE = re.compile(r"[□■○●◎◇◆△▲▽▼☆★※√✓✔☑☒▢▣▪▫]")
NUMBER_ONLY_RE = re.compile(r"^(\d+[\.\)]|[①-⑳]|[-•·]|제\s*\d+\s*조)$")
CLAUSE_START_RE = re.compile(
    r"^(제\s*\d+\s*조|[0-9]{1,2}\s*[.\)]|[①-⑳])"
)
SENTENCE_END_RE = re.compile(
    r"(다|요|음|함|짐)\s*[.\u3002]?[\"'”’)）]?\s*$"
)


def _compact(text: str) -> str:
    return re.sub(r"\s+", "", text or "").replace("·", "").replace(".", "")


def _levenshtein(a: str, b: str) -> int:
    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        curr = [i]
        for j, cb in enumerate(b, 1):
            curr.append(
                min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + (ca != cb))
            )
        prev = curr
    return prev[-1]


def _register_heif() -> None:
    try:
        from pillow_heif import register_heif_opener

        register_heif_opener()
    except Exception:
        pass


def decode_image(
    image_bytes: bytes, timing: dict[str, float | int] | None = None
) -> Image.Image:
    """바이트 → RGB, EXIF 회전 반영. 짧은 변은 최소 해상도로 키운다."""
    started = time.perf_counter()
    _register_heif()
    bio = io.BytesIO(image_bytes)
    try:
        img = Image.open(bio)
        img.load()
    except Exception as exc:
        raise ValueError(
            "이미지를 열 수 없습니다. JPEG, PNG, WebP로 올려 주세요."
        ) from exc
    if timing is not None:
        timing["image_decode"] = time.perf_counter() - started

    started = time.perf_counter()
    try:
        img = ImageOps.exif_transpose(img) or img
        if img.mode != "RGB":
            img = img.convert("RGB")

        width, height = img.size
        if timing is not None:
            timing["width"] = width
            timing["height"] = height

        long_side = max(width, height)
        if long_side <= 0:
            return img
        if long_side < MIN_LONG_SIDE:
            scale = MIN_LONG_SIDE / long_side
        elif long_side > MAX_LONG_SIDE:
            scale = MAX_LONG_SIDE / long_side
        else:
            return img
        return img.resize(
            (max(1, int(width * scale)), max(1, int(height * scale))),
            Image.Resampling.LANCZOS,
        )
    finally:
        if timing is not None:
            timing["image_preprocess"] = time.perf_counter() - started


def get_ocr():
    """PaddleOCR 3.x 싱글턴. 문서 방향·펼침·줄 방향 보정을 켠다."""
    global _ocr_instance
    if _ocr_instance is not None:
        return _ocr_instance

    # Windows CPU + oneDNN/PIR 조합에서 추론이 깨지는 경우가 있어 기본 엔진으로 둔다.
    os.environ.setdefault("PADDLE_PDX_ENABLE_MKLDNN_BYDEFAULT", "0")
    os.environ.setdefault("FLAGS_use_mkldnn", "0")

    from paddleocr import PaddleOCR

    ocr_device = os.getenv("OCR_DEVICE", "cpu")

    # UVDoc 펼침 + server det는 Windows CPU에서 0xC0000005로 프로세스가 죽는다.
    kwargs = {
        "lang": "korean",
        "use_doc_orientation_classify": True,
        "use_doc_unwarping": False,
        "use_textline_orientation": False,
        "text_detection_model_name": "PP-OCRv5_mobile_det",
        "text_recognition_model_name": "korean_PP-OCRv5_mobile_rec",
        "enable_mkldnn": False,
        "device": ocr_device,
    }
    try:
        _ocr_instance = PaddleOCR(**kwargs)
    except Exception as exc:
        logger.warning("문서 보정 OCR 초기화 실패, 기본 설정으로 재시도: %s", exc)
        _ocr_instance = PaddleOCR(
            lang="korean",
            use_doc_unwarping=False,
            use_textline_orientation=False,
            enable_mkldnn=False,
            device=ocr_device,
        )
    return _ocr_instance


def _box_xyxy(box: Any) -> tuple[float, float, float, float]:
    if box is None:
        return 0.0, 0.0, 0.0, 0.0
    try:
        if hasattr(box, "tolist"):
            box = box.tolist()
        flat: list[float] = []

        def _walk(node: Any) -> None:
            if isinstance(node, (list, tuple)):
                for item in node:
                    _walk(item)
            else:
                flat.append(float(node))

        _walk(box)
        if len(flat) >= 4 and len(flat) % 2 == 1:
            flat = flat[: len(flat) - 1]
        if len(flat) == 4:
            x1, y1, x2, y2 = flat
            return (
                float(min(x1, x2)),
                float(min(y1, y2)),
                float(max(x1, x2)),
                float(max(y1, y2)),
            )
        if len(flat) >= 6 and len(flat) % 2 == 0:
            xs = flat[0::2]
            ys = flat[1::2]
            return float(min(xs)), float(min(ys)), float(max(xs)), float(max(ys))
    except (TypeError, ValueError):
        pass
    return 0.0, 0.0, 0.0, 0.0


def _mapping_get(obj: Any, key: str, default: Any = None) -> Any:
    if obj is None:
        return default
    if isinstance(obj, dict):
        return obj.get(key, default)
    getter = getattr(obj, "get", None)
    if callable(getter):
        try:
            return getter(key, default)
        except TypeError:
            val = getter(key)
            return default if val is None else val
    return getattr(obj, key, default)


def _blocks_from_ocr_result(result: Any, page: int) -> list[dict]:
    pages = result if isinstance(result, list) else [result]
    blocks: list[dict] = []
    for result_index, item in enumerate(pages):
        if item is None:
            continue
        texts = _mapping_get(item, "rec_texts") or []
        scores = _mapping_get(item, "rec_scores") or []
        polys = (
            _mapping_get(item, "rec_polys")
            or _mapping_get(item, "rec_boxes")
            or _mapping_get(item, "dt_polys")
            or []
        )
        for i, raw in enumerate(texts):
            text = str(raw or "").strip()
            if not text:
                continue
            score = float(scores[i]) if i < len(scores) else 1.0
            if score < MIN_CONF_TITLE:
                continue
            box = polys[i] if i < len(polys) else None
            x1, y1, x2, y2 = _box_xyxy(box)
            blocks.append(
                {
                    "text": text,
                    "confidence": score,
                    "x1": x1,
                    "y1": y1,
                    "x2": x2,
                    "y2": y2,
                    "cx": (x1 + x2) / 2,
                    "cy": (y1 + y2) / 2,
                    "page": page,
                    "result_index": result_index,
                    "detection_index": i,
                }
            )
    blocks.sort(key=lambda b: (b["cy"], b["cx"]))
    return blocks


def debug_ocr_blocks(blocks: list[dict]) -> None:
    """명시적으로 활성화된 경우에만 OCR block의 좌표 진단 정보를 기록합니다."""
    if os.getenv("OCR_BLOCK_DEBUG", "").lower() not in {"1", "true", "yes", "on"}:
        return
    for block in blocks:
        logger.info(
            "[OCR BLOCK DEBUG] detection_index=%s text=%r score=%.6f "
            "x1=%.1f y1=%.1f x2=%.1f y2=%.1f cx=%.1f cy=%.1f height=%.1f",
            block.get("detection_index"),
            block.get("text", ""),
            float(block.get("confidence", 0.0)),
            float(block.get("x1", 0.0)),
            float(block.get("y1", 0.0)),
            float(block.get("x2", 0.0)),
            float(block.get("y2", 0.0)),
            float(block.get("cx", 0.0)),
            float(block.get("cy", 0.0)),
            float(block.get("y2", 0.0)) - float(block.get("y1", 0.0)),
        )


def _reading_order(blocks: list[dict]) -> list[dict]:
    """세로 영역이 충분히 겹치는 block을 같은 줄로 묶어 읽기 순서를 복원합니다."""
    if len(blocks) < 2:
        return list(blocks)

    def _value(block: dict, key: str) -> float:
        return float(block.get(key, 0.0))

    def _overlap_ratio(left: dict, right: dict) -> float:
        overlap = max(
            0.0,
            min(_value(left, "y2"), _value(right, "y2"))
            - max(_value(left, "y1"), _value(right, "y1")),
        )
        smaller_height = min(
            max(0.0, _value(left, "y2") - _value(left, "y1")),
            max(0.0, _value(right, "y2") - _value(right, "y1")),
        )
        return overlap / smaller_height if smaller_height else 0.0

    lines: list[list[dict]] = []
    for block in sorted(
        blocks,
        key=lambda item: (
            _value(item, "y1"),
            _value(item, "cy"),
            _value(item, "x1"),
        ),
    ):
        matches = []
        for index, line in enumerate(lines):
            overlap = max(_overlap_ratio(block, member) for member in line)
            if overlap >= 0.5:
                line_y = sum(_value(member, "cy") for member in line) / len(line)
                matches.append((overlap, -abs(_value(block, "cy") - line_y), index))
        if matches:
            _, _, line_index = max(matches)
            lines[line_index].append(block)
        else:
            lines.append([block])

    lines.sort(
        key=lambda line: (
            sum(_value(block, "cy") for block in line) / len(line),
            min(_value(block, "y1") for block in line),
        )
    )
    ordered = []
    for line in lines:
        # NUMBER_ONLY block도 실제 x1이 본문보다 왼쪽이면 자연스럽게 줄 맨 앞에 온다.
        ordered.extend(
            sorted(
                line,
                key=lambda block: (
                    _value(block, "x1"),
                    0 if NUMBER_ONLY_RE.match(str(block.get("text", "")).strip()) else 1,
                    _value(block, "cx"),
                ),
            )
        )
    return ordered

def ocr_image(
    image_bytes: bytes,
    page: int = 0,
    timing: dict[str, float | int] | None = None,
) -> list[dict]:
    """한 장 OCR. 블록은 (y, x) 읽기 순."""
    image = decode_image(image_bytes, timing=timing)
    print(f"인식 중… {image.size[0]}x{image.size[1]} (페이지 {page + 1})", flush=True)
    ocr = get_ocr()

    started = time.perf_counter()
    fd, tmp_path = tempfile.mkstemp(suffix=".png")
    os.close(fd)
    try:
        image.save(tmp_path, format="PNG")
        if timing is not None:
            timing["temp_file_write"] = time.perf_counter() - started

        started = time.perf_counter()
        result = ocr.predict(
            tmp_path,
            use_doc_unwarping=False,
            use_textline_orientation=False,
        )
        if timing is not None:
            timing["paddle_predict"] = time.perf_counter() - started
    finally:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass

    started = time.perf_counter()
    blocks = _blocks_from_ocr_result(result, page)
    debug_ocr_blocks(blocks)
    if timing is not None:
        timing["result_parse"] = time.perf_counter() - started
    return blocks


def extract_full_text(blocks: list[dict]) -> str:
    lines = [
        b["text"]
        for b in blocks
        if b.get("text") and b.get("confidence", 1.0) >= MIN_CONF_KEEP
    ]
    return "\n".join(lines)


def _is_title_text(text: str) -> bool:
    compact = _compact(text)
    if not compact:
        return False
    if compact in {"특약"}:
        return True
    if TITLE_LINE_RE.search(text):
        return True
    for marker in TITLE_MARKERS:
        if marker in compact and len(compact) <= 24:
            return True
        if 4 <= len(compact) <= 12:
            dist = _levenshtein(compact, marker)
            allowed = 1 if len(marker) <= 6 else 2
            if dist <= allowed:
                return True
    return False


def _title_leftover(text: str) -> str:
    """제목 줄에서 표제 다음의 본문만 남긴다."""
    stripped = TITLE_LINE_RE.sub("", text, count=1)
    stripped = re.sub(r"^[\s:\-–—|/]+", "", stripped).strip()
    if stripped != text.strip():
        return stripped
    compact = _compact(text)
    for marker in sorted(TITLE_MARKERS, key=len, reverse=True):
        if compact.startswith(marker) or _levenshtein(compact[: len(marker)], marker) <= 1:
            rest = compact[len(marker) :]
            return rest.strip(" :-")
    return ""


def _is_end_label(text: str) -> bool:
    """짧은 서명/당사자 라벨만 종료. '임대인은 …' 같은 본문은 자르지 않는다."""
    raw = (text or "").strip()
    compact = _compact(raw)
    if not compact or len(compact) >= 16:
        return False
    if _PARTICLE_RE.match(compact):
        return False

    for label in END_LABELS:
        clean = _compact(label)
        if compact == clean:
            return True
        if compact.startswith(clean) and len(compact) <= len(clean) + 6:
            rest = compact[len(clean) :]
            if rest in ("인", "(인)", "날인", "서명", "확인"):
                return True
            if _levenshtein(compact, clean) <= 1:
                return True
        if 3 <= len(compact) <= 12 and _levenshtein(compact, clean) <= 1:
            return True
    return False


def _same_row(block: dict, title: dict) -> bool:
    return block["y1"] < title["y2"] + 8 and block["y2"] > title["y1"] - 8


def _after_title(block: dict, title: dict) -> bool:
    if block["page"] != title["page"]:
        return block["page"] > title["page"]
    if block is title:
        return False
    if _same_row(block, title) and block["cx"] > title["x2"]:
        return True
    return block["y1"] >= title["y2"] - 4


def _is_clause_start(text: str) -> bool:
    t = (text or "").strip()
    if not t:
        return False
    if NUMBER_ONLY_RE.match(t):
        return True
    return bool(CLAUSE_START_RE.match(t))


def _sentence_complete(text: str) -> bool:
    t = (text or "").strip()
    if not t or NUMBER_ONLY_RE.match(t):
        return False
    if SENTENCE_END_RE.search(t):
        return True
    return len(t) > 8 and t.endswith((".", "。", "다"))


def _clip_to_clauses(lines: list[str]) -> list[str]:
    """
    끝 문구를 나열하지 않고, 번호 조항 구간만 남긴다.
    1~N조가 있으면 첫 번호부터 마지막 번호 조항이 문장을 끝낼 때까지만 유지한다.
    번호가 없으면(비정형 특약) 받은 줄을 그대로 둔다.
    """
    cleaned = [ln.strip() for ln in lines if ln and ln.strip()]
    starts = [i for i, ln in enumerate(cleaned) if _is_clause_start(ln)]
    if not starts:
        return cleaned

    first = starts[0]
    last = starts[-1]
    end = last + 1
    while end < len(cleaned):
        if _is_clause_start(cleaned[end]):
            end += 1
            continue
        if _sentence_complete(cleaned[end - 1]):
            break
        end += 1
    return cleaned[first:end]


def extract_special_terms_from_pages(pages: list[list[dict]]) -> str | None:
    """페이지별 블록에서 특약 제목 아래 조항만 모은다."""
    title: dict | None = None
    collected: list[str] = []

    def _finish() -> str | None:
        clipped = _clip_to_clauses(collected)
        text = "\n".join(clipped).strip()
        return text or None

    for raw_blocks in pages:
        blocks = _reading_order(raw_blocks)
        if title is None:
            heading = next((b for b in blocks if _is_title_text(b["text"])), None)
            if heading is None:
                continue
            title = heading
            leftover = _title_leftover(heading["text"])
            if leftover:
                collected.append(leftover)
            for block in blocks:
                if block is heading:
                    continue
                if not _after_title(block, heading):
                    continue
                if _is_end_label(block["text"]):
                    return _finish()
                collected.append(block["text"])
            continue

        for block in blocks:
            if _is_end_label(block["text"]):
                return _finish()
            collected.append(block["text"])

    return _finish()


def _unspace_glossary(text: str) -> str:
    out = text
    for term in GLOSSARY_TERMS:
        if len(term) < 2:
            continue
        pattern = r"\s*".join(map(re.escape, term))
        out = re.sub(pattern, term, out)
    return out


def _apply_confusions(text: str) -> str:
    out = text
    for wrong, right in sorted(OCR_CONFUSIONS.items(), key=lambda x: len(x[0]), reverse=True):
        if wrong == right:
            continue
        out = out.replace(wrong, right)
    return out


def _restore_clauses(text: str) -> str:
    lines = [ln.strip() for ln in text.splitlines()]
    lines = [ln for ln in lines if ln]
    merged: list[str] = []
    i = 0
    while i < len(lines):
        if NUMBER_ONLY_RE.match(lines[i]) and i + 1 < len(lines):
            merged.append(f"{lines[i]} {lines[i + 1]}")
            i += 2
            continue
        merged.append(lines[i])
        i += 1
    return "\n".join(merged)


def normalize_special_terms(text: str | None) -> str | None:
    """추출된 특약에만 적용하는 오탈자·공백·조항 번호 정리."""
    if not text or not text.strip():
        return None

    out = JUNK_CHARS_RE.sub("", text)
    out = out.replace("\u3000", " ")
    out = re.sub(r"[ \t]+", " ", out)
    out = re.sub(r"\n{3,}", "\n\n", out)
    out = _unspace_glossary(out)
    out = _apply_confusions(out)
    out = _restore_clauses(out)
    out = re.sub(r"(?m)^(\d+[\.\)])(?=\S)", r"\1 ", out)
    out = "\n".join(ln.strip() for ln in out.splitlines() if ln.strip())
    return out.strip() or None


def process_images(images_bytes: list[bytes]) -> dict:
    """
    여러 장을 페이지 순서대로 OCR하고 정제된 특약만 반환.
    Returns: { "full_text": str, "special_terms": str | None }
    """
    pages: list[list[dict]] = []
    full_parts: list[str] = []
    ocr_detail = {
        "image_decode": 0.0,
        "image_preprocess": 0.0,
        "temp_file_write": 0.0,
        "paddle_predict": 0.0,
        "result_parse": 0.0,
        "special_term_extract": 0.0,
    }
    image_dimensions = []
    paddle_predict_per_image = []

    for idx, img_bytes in enumerate(images_bytes):
        image_timing: dict[str, float | int] = {}
        blocks = ocr_image(img_bytes, page=idx, timing=image_timing)
        pages.append(blocks)

        started = time.perf_counter()
        full_parts.append(extract_full_text(blocks))
        image_timing["result_parse"] = (
            float(image_timing.get("result_parse", 0.0))
            + time.perf_counter()
            - started
        )

        for name in ocr_detail:
            if name != "special_term_extract":
                ocr_detail[name] += float(image_timing.get(name, 0.0))
        image_dimensions.append(
            {
                "width": int(image_timing.get("width", 0)),
                "height": int(image_timing.get("height", 0)),
            }
        )
        paddle_predict_per_image.append(
            {
                "index": idx + 1,
                "seconds": float(image_timing.get("paddle_predict", 0.0)),
            }
        )

    full_text = "\n".join(part for part in full_parts if part).strip()

    started = time.perf_counter()
    raw_terms = extract_special_terms_from_pages(pages)
    special_terms = normalize_special_terms(raw_terms)
    ocr_detail["special_term_extract"] = time.perf_counter() - started

    return {
        "full_text": full_text,
        "special_terms": special_terms,
        "special_terms_raw": raw_terms,
        "_performance": {
            "ocr_detail": ocr_detail,
            "image_dimensions": image_dimensions,
            "paddle_predict_per_image": paddle_predict_per_image,
        },
    }
