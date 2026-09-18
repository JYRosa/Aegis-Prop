import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/asyncHandler.js";
import { removeUploadedImages } from "../utils/uploads.js";
import { sanitizeUser } from "../utils/userMapper.js";
import { requireString } from "../utils/validators.js";

/** 내 프로필 조회 */
export async function getUserById(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    throw new AppError("사용자를 찾을 수 없습니다.", 404);
  }

  return sanitizeUser(user);
}

/** 내 닉네임 변경 */
export async function updateNickname(userId, body) {
  const nickname = requireString(body?.nickname, "닉네임");

  if (nickname.length < 2 || nickname.length > 20) {
    throw new AppError("닉네임은 2자 이상 20자 이하여야 합니다.", 400);
  }

  const existingNickname = await prisma.user.findFirst({
    where: {
      id: { not: userId },
      nickname: { equals: nickname, mode: "insensitive" },
    },
    select: { id: true },
  });

  if (existingNickname) {
    throw new AppError("이미 사용 중인 닉네임입니다.", 409);
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: { nickname },
  });

  return sanitizeUser(user);
}

/** 내 게시글 목록 (최신순 + 페이징) */
export async function getMyPosts(userId, { page, limit, skip }) {
  const [items, total] = await prisma.$transaction([
    prisma.post.findMany({
      where: { authorId: userId },
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        createdAt: true,
      },
    }),
    prisma.post.count({ where: { authorId: userId } }),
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

/** 현재 사용자 탈퇴 — 관련 DB 레코드는 Prisma cascade 정책을 따릅니다. */
export async function deleteCurrentUser(userId) {
  const posts = await prisma.post.findMany({
    where: { authorId: userId },
    select: { images: true },
  });

  await prisma.user.delete({ where: { id: userId } });
  await removeUploadedImages(posts.flatMap((post) => post.images ?? []));

  return { message: "회원 탈퇴가 완료되었습니다." };
}
