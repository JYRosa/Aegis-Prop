import { env } from "../config/env.js";
import { AppError } from "../utils/asyncHandler.js";
import { saveSpecialTerm } from "./specialTermService.js";

const ANALYZE_TIMEOUT_MS = 180_000;

function extractAiError(payload, status) {
  const detail = payload?.detail ?? payload?.message;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return `분석 실패 (${status})`;
}

/**
 * 계약서 이미지 스트림을 backend-ai로 넘긴 뒤, 특약만 PostgreSQL에 저장한다.
 */
export async function analyzeAndSaveSpecialTerms(userId, req) {
  const contentType = req.headers["content-type"];
  if (!contentType?.includes("multipart/form-data")) {
    throw new AppError("이미지 파일을 업로드해 주세요.", 400);
  }

  let response;
  try {
    response = await fetch(`${env.aiApiUrl}/api/ai/analyze`, {
      method: "POST",
      headers: {
        "content-type": contentType,
      },
      body: req,
      duplex: "half",
      signal: AbortSignal.timeout(ANALYZE_TIMEOUT_MS),
    });
  } catch (err) {
    if (err.name === "TimeoutError" || err.name === "AbortError") {
      throw new AppError("계약서 분석 시간이 초과되었습니다.", 504);
    }
    throw new AppError("AI 분석 서버에 연결할 수 없습니다.", 502);
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new AppError(extractAiError(payload, response.status), response.status);
  }

  const analysis = payload.analysis ?? "";
  const ragContext = payload.rag_context ?? null;
  const saved = await saveSpecialTerm(userId, {
    content: payload.special_terms,
    analysis,
    ragContext,
  });

  return {
    ocr_text: payload.ocr_text ?? "",
    special_terms: payload.special_terms ?? null,
    analysis,
    rag_context: ragContext,
    saved,
  };
}
