"""
PaddleOCR 기반 계약서 특약사항 추출 모듈.
이미지에서 텍스트를 인식하고, 특약사항 영역만 분리해서 반환합니다.
"""

import re
import tempfile
import os
from paddleocr import PaddleOCR

_ocr_instance = None

SPECIAL_TERMS_MARKERS = [
    "특약사항", "특약 사항", "특 약 사 항",
    "특약조항", "특약 조항",
    "기타 특약", "기타특약",
    "추가 약정", "추가약정",
]

END_MARKERS = [
    "서명", "날인", "계약자", "임대인", "임차인",
    "매도인", "매수인", "중개업자", "개업공인중개사",
    "확인·설명", "중개대상물",
]


def get_ocr():
    global _ocr_instance
    if _ocr_instance is None:
        _ocr_instance = PaddleOCR(
            use_angle_cls=True,
            lang="korean",
            show_log=False,
        )
    return _ocr_instance


def ocr_image(image_bytes: bytes) -> list[dict]:
    """이미지 바이트에서 OCR 수행, 텍스트 블록 리스트 반환 (y좌표 정렬)."""
    ocr = get_ocr()

    suffix = ".png"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(image_bytes)
        tmp_path = tmp.name

    try:
        result = ocr.ocr(tmp_path, cls=True)
    finally:
        os.unlink(tmp_path)

    blocks = []
    if not result:
        return blocks

    for page in result:
        if not page:
            continue
        for line in page:
            box, (text, confidence) = line
            y_center = (box[0][1] + box[2][1]) / 2
            blocks.append({
                "text": text.strip(),
                "confidence": confidence,
                "y": y_center,
            })

    blocks.sort(key=lambda b: b["y"])
    return blocks


def extract_full_text(blocks: list[dict]) -> str:
    """OCR 블록 리스트를 한 줄씩 이어 전체 텍스트로 반환."""
    return "\n".join(b["text"] for b in blocks if b["text"])


def extract_special_terms(full_text: str) -> str | None:
    """전체 OCR 텍스트에서 특약사항 영역만 추출."""
    lines = full_text.split("\n")
    start_idx = None

    for i, line in enumerate(lines):
        normalized = re.sub(r"\s+", "", line)
        for marker in SPECIAL_TERMS_MARKERS:
            clean_marker = re.sub(r"\s+", "", marker)
            if clean_marker in normalized:
                start_idx = i + 1
                break
        if start_idx is not None:
            break

    if start_idx is None:
        return None

    end_idx = len(lines)
    for i in range(start_idx, len(lines)):
        normalized = re.sub(r"\s+", "", lines[i])
        for end_marker in END_MARKERS:
            clean_end = re.sub(r"\s+", "", end_marker)
            if clean_end in normalized and len(normalized) < 30:
                end_idx = i
                break
        if end_idx != len(lines):
            break

    extracted = "\n".join(lines[start_idx:end_idx]).strip()
    return extracted if extracted else None


def process_images(images_bytes: list[bytes]) -> dict:
    """
    여러 이미지를 OCR 처리하고 특약사항을 추출.
    Returns: { "full_text": str, "special_terms": str | None }
    """
    all_blocks = []
    for img_bytes in images_bytes:
        blocks = ocr_image(img_bytes)
        all_blocks.extend(blocks)

    full_text = extract_full_text(all_blocks)
    special_terms = extract_special_terms(full_text)

    return {
        "full_text": full_text,
        "special_terms": special_terms,
    }
