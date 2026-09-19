import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/asyncHandler.js";

function optionalText(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

/** [위험도] 구간 안의 Level 1~5만 정규화한다. */
export function extractRiskLevel(analysis) {
  const text = optionalText(analysis);
  if (!text) return null;

  const section = text.match(
    /\[위험도(?:\s*:\s*([^\]]+))?\]\s*([\s\S]*?)(?=\n\s*\[(?:판단 근거|관련 법률 및 판례|관련 법령 및 판례|수정 권고사항)\]|$)/i,
  );
  if (!section) return null;

  const level = `${section[1] ?? ""}\n${section[2] ?? ""}`.match(
    /\bLevel\s*([1-5])\b/i,
  );
  return level ? `Level ${level[1]}` : null;
}

/**
 * 추출된 특약사항과 완료된 분석 결과를 사용자 계정에 한 번에 저장한다.
 * 특약이 빈 문자열이면 저장하지 않는다.
 */
export async function saveSpecialTerm(userId, values) {
  const data = typeof values === "string" ? { content: values } : values ?? {};
  const content = optionalText(data.content);
  if (!content) return null;

  const analysis = optionalText(data.analysis);
  const ragContext = optionalText(data.ragContext);
  const riskLevel = extractRiskLevel(analysis);

  return prisma.specialTerm.create({
    data: {
      userId,
      content,
      analysis,
      ragContext,
      riskLevel,
    },
    select: {
      id: true,
      riskLevel: true,
      createdAt: true,
    },
  });
}

/** 내 특약사항 목록 (최신순) */
export async function getMySpecialTerms(userId, { page, limit, skip }) {
  const [items, total] = await prisma.$transaction([
    prisma.specialTerm.findMany({
      where: { userId },
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        content: true,
        createdAt: true,
      },
    }),
    prisma.specialTerm.count({ where: { userId } }),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

/** 완료된 내 분석 목록 — 큰 본문 필드는 선택하지 않는다. */
export async function getMyAnalyses(userId, { page, limit, skip }) {
  const where = {
    userId,
    analysis: { not: null },
  };
  const [items, total] = await prisma.$transaction([
    prisma.specialTerm.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        riskLevel: true,
        createdAt: true,
      },
    }),
    prisma.specialTerm.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

/** 완료된 내 분석 상세 — 소유자 조건을 쿼리에 함께 적용한다. */
export async function getMyAnalysisById(userId, analysisId) {
  const item = await prisma.specialTerm.findFirst({
    where: {
      id: analysisId,
      userId,
      analysis: { not: null },
    },
    select: {
      id: true,
      content: true,
      analysis: true,
      ragContext: true,
      riskLevel: true,
      createdAt: true,
    },
  });

  if (!item) {
    throw new AppError("분석 내역을 찾을 수 없습니다.", 404);
  }

  return {
    id: item.id,
    specialTerms: item.content,
    analysis: item.analysis,
    ragContext: item.ragContext,
    riskLevel: item.riskLevel,
    createdAt: item.createdAt,
  };
}