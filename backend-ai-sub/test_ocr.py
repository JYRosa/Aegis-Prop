"""
OCR 파이프라인 단독 테스트.

RAG/LLM을 타지 않고 이미지 → 전체 텍스트 / 특약 추출 / 전처리 결과만 비교합니다.

AI 서버(uvicorn/RAG/LLM)는 켜지 않습니다. PaddleOCR + 특약 추출 + 전처리만 돕니다.

실행 (backend-ai 가상환경):
  ..\\backend-ai\\venv\\Scripts\\python.exe test_ocr.py
  ..\\backend-ai\\venv\\Scripts\\python.exe test_ocr.py 계약서.jpg
  ..\\backend-ai\\venv\\Scripts\\python.exe test_ocr.py --self-test
"""

from __future__ import annotations

import argparse
import io
import re
import sys
from pathlib import Path

AI_DIR = Path(__file__).resolve().parents[1] / "backend-ai"
sys.path.insert(0, str(AI_DIR))

from ocr import (  # noqa: E402
    extract_full_text,
    extract_special_terms_from_pages,
    normalize_special_terms,
    process_images,
)

IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff", ".bmp", ".heic"}
RESULT_PATH = Path(__file__).resolve().parent / "ocr_last_result.txt"


def _configure_stdio() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except Exception:
            pass


def _block(text: str, y: float, x: float = 10, page: int = 0, conf: float = 0.95) -> dict:
    return {
        "text": text,
        "confidence": conf,
        "x1": x,
        "y1": y,
        "x2": x + max(40, len(text) * 8),
        "y2": y + 18,
        "cx": x + 20,
        "cy": y + 9,
        "page": page,
    }


def run_self_test() -> int:
    failed = 0

    def check(name: str, got, expected) -> None:
        nonlocal failed
        if got != expected:
            failed += 1
            print(f"  FAIL  {name}")
            print(f"        expected: {expected!r}")
            print(f"        got:      {got!r}")
        else:
            print(f"  ok    {name}")

    page = [
        _block("부동산 임대차 계약서", 10),
        _block("특악사항", 80),  # OCR 오탈자 제목
        _block("1. 임차인은 원상복구할 의무가 있다.", 110),
        _block("2. 임대인은 보증금을 계약 종료 시 반환한다.", 140),
        _block("3. 위약금은 계약금의 배액으로 한다.", 170),
        _block("임대인", 240),
        _block("임차인", 270),
    ]
    extracted = extract_special_terms_from_pages([page])
    check(
        "본문 임대인/임차인 조사는 자르지 않음",
        extracted,
        "1. 임차인은 원상복구할 의무가 있다.\n"
        "2. 임대인은 보증금을 계약 종료 시 반환한다.\n"
        "3. 위약금은 계약금의 배액으로 한다.",
    )

    fuzzy_page = [
        _block("특약 사 항", 40),
        _block("보증금은 무이자로 한다.", 90),
        _block("서명", 200),
    ]
    check(
        "띄어쓴 제목 인식",
        extract_special_terms_from_pages([fuzzy_page]),
        "보증금은 무이자로 한다.",
    )

    page1 = [
        _block("특약사항", 50, page=0),
        _block("1. 관리비는 임차인 부담.", 90, page=0),
    ]
    page2 = [
        _block("2. 반려동물을 키울 수 없다.", 20, page=1),
        _block("개업공인중개사", 220, page=1),
    ]
    check(
        "페이지를 넘어 특약 이어붙이기",
        extract_special_terms_from_pages([page1, page2]),
        "1. 관리비는 임차인 부담.\n2. 반려동물을 키울 수 없다.",
    )

    same_line = [
        _block("특약사항", 80, x=10),
        _block("원상복구 특약은 임차인이 부담한다.", 82, x=200),
        _block("날인", 200, x=10),
    ]
    check(
        "제목 오른쪽 같은 줄 본문 포함",
        extract_special_terms_from_pages([same_line]),
        "원상복구 특약은 임차인이 부담한다.",
    )

    check(
        "제목 없으면 None",
        extract_special_terms_from_pages([[_block("주소 서울시", 10)]]),
        None,
    )

    messy = (
        "특 약 사 항\n"
        "□ 1.\n"
        "임자인은 원상북구 의무가 있다.\n"
        "보 증 금 은 무이자"
    )
    normalized = normalize_special_terms(messy)
    check(
        "용어 사전·혼동쌍·조항 번호 복원",
        normalized,
        "특약사항\n1. 임차인은 원상복구 의무가 있다.\n보증금 은 무이자",
    )

    # "보 증 금 은" → unspace 보증금 + leftover " 은"
    # _unspace_glossary uses \s* between chars of 보증금 only, so
    # "보 증 금 은 무이자" → "보증금 은 무이자" after unspace... 
    # actually pattern is 보\s*증\s*금 which matches "보 증 금" and leaves " 은 무이자"
    # Then we strip lines... "보증금 은 무이자" 
    # Wait, after JUNK and space collapse: "특 약 사 항\n1.\n임자인은...\n보 증 금 은 무이자"
    # NUMBER_ONLY merges "1." with next line → "1. 임자인은..."
    # Then confusions 임자인→임차인, 원상북구→원상복구
    # unspace 특약사항, 보증금
    #
    # Order in normalize: junk, spaces, unspace, confusions, restore clauses
    # So "1.\n임자인은" is still two lines when restore runs... good.
    #
    # "보 증 금 은 무이자" after space collapse stays (single spaces)
    # unspace: 보\s*증\s*금 matches "보 증 금" → "보증금 은 무이자"

    check("전처리 None 유지", normalize_special_terms("   "), None)

    full = extract_full_text(page)
    check("full_text는 페이지 전체", "특악사항" in full and "임대인" in full, True)

    footer_page = [
        _block("특약사항", 40),
        _block("1. 현장을 확인한 상태로 인수한다.", 80),
        _block("2. 파손 시 변상한다.", 110),
        _block("*입금계좌:농협 123-456", 140),
        _block("본 계약을 증명하기 위하여 서명 날인한다.", 170),
        _block("임대인", 200),
    ]
    check(
        "번호 조항 뒤 꼬리(계좌/증명문)는 버린다",
        extract_special_terms_from_pages([footer_page]),
        "1. 현장을 확인한 상태로 인수한다.\n2. 파손 시 변상한다.",
    )

    wrap_page = [
        _block("특약사항", 40),
        _block("1.", 70),
        _block("인수인계를 진행한다.", 90),
        _block("물품을 반환하", 110),
        _block("2.", 130),
        _block("며 파손 시 변상한다.", 150),
        _block("2025년 02월 02일", 180),
        _block("임대인", 210),
    ]
    check(
        "조항 번호가 줄바꿈돼도 마지막 조항까지 유지",
        extract_special_terms_from_pages([wrap_page]),
        "1.\n인수인계를 진행한다.\n물품을 반환하\n2.\n며 파손 시 변상한다.",
    )

    print()
    if failed:
        print(f"self-test: {failed} failed")
        return 1
    print("self-test: all passed")
    return 0


def _make_synth_contract() -> bytes:
    from PIL import Image, ImageDraw, ImageFont

    font_path = Path(r"C:\Windows\Fonts\malgun.ttf")
    if not font_path.exists():
        font_path = Path("/usr/share/fonts/truetype/nanum/NanumGothic.ttf")
    if font_path.exists():
        title_font = ImageFont.truetype(str(font_path), 36)
        body_font = ImageFont.truetype(str(font_path), 28)
    else:
        title_font = body_font = ImageFont.load_default()

    img = Image.new("RGB", (1240, 1754), (250, 249, 246))
    draw = ImageDraw.Draw(img)
    draw.rectangle((40, 40, 1200, 1714), outline=(26, 26, 26), width=2)

    lines = [
        (80, "부동산 임대차 계약서", title_font),
        (160, "소재지 서울특별시 중구 세종대로 1", body_font),
        (210, "보증금 금 오천만원정", body_font),
        (300, "특약사항", title_font),
        (380, "1. 임차인은 원상복구할 의무가 있다.", body_font),
        (440, "2. 임대인은 보증금을 계약 종료 시 반환한다.", body_font),
        (500, "3. 위약금은 계약금의 배액으로 한다.", body_font),
        (620, "임대인", body_font),
        (680, "임차인", body_font),
    ]
    for y, text, font in lines:
        draw.text((80, y), text, fill=(26, 26, 26), font=font)

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def run_synth() -> int:
    print("합성 계약서 이미지로 PaddleOCR 3.x 파이프라인 실행…")
    result = process_images([_make_synth_contract()])
    print("\n--- full_text ---")
    print(result["full_text"] or "(empty)")
    print("\n--- special_terms_raw ---")
    print(result.get("special_terms_raw") or "(none)")
    print("\n--- special_terms (normalized, RAG 입력) ---")
    print(result["special_terms"] or "(none)")

    terms = result["special_terms"] or ""
    ok = True
    if "원상복구" not in terms and "임차인" not in terms:
        print("\nFAIL: 특약 본문이 비어 있거나 핵심 문구가 없습니다.")
        ok = False
    if terms.count("임대인") + terms.count("임차인") > 4:
        print("\nWARN: 서명란 라벨이 특약에 섞였을 수 있습니다.")
    if not ok:
        return 1
    print("\nsynth: special_terms extracted")
    return 0


def _read_expected(path: Path) -> str:
    return path.read_text(encoding="utf-8").strip()


def _collect_images(items: list[Path]) -> list[Path]:
    found: list[Path] = []
    for item in items:
        if item.is_dir():
            found.extend(
                sorted(
                    p
                    for p in item.iterdir()
                    if p.is_file() and p.suffix.lower() in IMAGE_SUFFIXES
                )
            )
        else:
            found.append(item)
    return found


def _format_result(paths: list[Path], result: dict) -> str:
    names = ", ".join(p.name for p in paths)
    parts = [
        f"파일: {names}",
        "",
        "=== 1. OCR 전체 텍스트 ===",
        result["full_text"] or "(없음)",
        "",
        "=== 2. 특약 추출 (전처리 전) ===",
        result.get("special_terms_raw") or "(특약 구간을 찾지 못함)",
        "",
        "=== 3. 전처리 결과 (RAG에 넘길 텍스트) ===",
        result["special_terms"] or "(없음)",
    ]
    return "\n".join(parts) + "\n"


def _print_and_save(paths: list[Path], result: dict, out_path: Path) -> None:
    text = _format_result(paths, result)
    print(text)
    out_path.write_text(text, encoding="utf-8")
    print(f"(UTF-8 저장: {out_path})")


def run_files(paths: list[Path], expected: Path | None, out_path: Path) -> int:
    images = [p.read_bytes() for p in paths]
    print(f"OCR {len(images)}장 — AI 서버/RAG/LLM 없이 로컬만 사용", flush=True)
    print("모델 로드 후 인식까지 1~2분 걸릴 수 있습니다. 출력이 없어도 정상입니다.", flush=True)
    result = process_images(images)
    _print_and_save(paths, result, out_path)

    if expected is None:
        if not result["special_terms"]:
            print("특약을 추출하지 못했습니다.")
            return 1
        return 0

    want = _read_expected(expected)
    got = (result["special_terms"] or "").strip()
    if got == want:
        print(f"expected 일치: {expected}")
        return 0
    print(f"expected 불일치: {expected}")
    print("--- want ---")
    print(want)
    return 1


def _parse_input_paths(raw: str) -> list[Path]:
    """탐색기 드래그(& '경로'), 따옴표, 쉼표 구분 경로를 파일 목록으로 바꾼다."""
    cleaned = raw.strip()
    cleaned = re.sub(r"^&\s+", "", cleaned)
    cleaned = cleaned.strip().strip('"').strip("'")
    if not cleaned:
        return []
    single = Path(cleaned)
    if single.exists():
        return [single]
    return [
        Path(p.strip().strip('"').strip("'"))
        for p in re.split(r"[,;]", cleaned)
        if p.strip()
    ]


def run_interactive(out_path: Path) -> int:
    print("=" * 56)
    print("  계약서 OCR 테스트")
    print("  AI 서버를 켜지 않습니다. 인식 → 특약 추출 → 전처리만 합니다.")
    print("  이미지/폴더 경로를 붙여넣으세요. (q: 종료)")
    print("=" * 56)

    while True:
        try:
            raw = input("\n이미지 경로:\n> ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\n종료합니다.")
            return 0
        if raw.lower() in ("q", "quit", "exit"):
            print("종료합니다.")
            return 0
        paths = _collect_images(_parse_input_paths(raw))
        missing = [p for p in paths if not p.is_file()]
        if missing or not paths:
            print("파일을 찾지 못했습니다. 경로를 다시 확인하세요.")
            continue
        try:
            run_files(paths, None, out_path)
        except Exception as exc:
            print(f"OCR 실패: {exc}")
    return 0


def main() -> int:
    _configure_stdio()
    parser = argparse.ArgumentParser(
        description="AI 서버 없이 계약서 OCR → 특약 추출 → 전처리만 테스트"
    )
    parser.add_argument("images", nargs="*", type=Path, help="계약서 이미지 또는 폴더")
    parser.add_argument("--self-test", action="store_true", help="추출/전처리 단위 테스트")
    parser.add_argument("--synth", action="store_true", help="합성 이미지로 OCR 엔진 확인")
    parser.add_argument("--expected", type=Path, help="정답 특약 텍스트 파일")
    parser.add_argument(
        "--out",
        type=Path,
        default=RESULT_PATH,
        help="결과 저장 경로 (기본: ocr_last_result.txt)",
    )
    args = parser.parse_args()

    if args.self_test:
        return run_self_test()
    if args.synth:
        return run_synth()
    if args.images:
        paths = _collect_images(args.images)
        missing = [p for p in paths if not p.is_file()]
        if missing or not paths:
            print("파일을 찾을 수 없습니다:", ", ".join(str(p) for p in (missing or args.images)))
            return 1
        return run_files(paths, args.expected, args.out)

    return run_interactive(args.out)


if __name__ == "__main__":
    raise SystemExit(main())
