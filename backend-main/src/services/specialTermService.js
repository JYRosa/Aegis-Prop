import { prisma } from "../config/prisma.js";

/**
 * 추출된 특약사항을 사용자 계정에 저장한다.
 * 빈 문자열이면 저장하지 않는다.
 */
export async function saveSpecialTerm(userId, content) {
  const trimmed = typeof content === "string" ? content.trim() : "";
  if (!trimmed) return null;

  return prisma.specialTerm.create({
    data: {
      userId,
      content: trimmed,
    },
    select: {
      id: true,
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
