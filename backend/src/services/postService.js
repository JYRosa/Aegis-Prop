import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/asyncHandler.js";
import { requireString } from "../utils/validators.js";

/** 목록 조회 시 공통 작성자 선택 필드 */
const authorSelect = {
  id: true,
  name: true,
  roles: true,
};

/**
 * 게시글 목록 조회 (최신순 + 페이징)
 * 작성자 이름(name)을 포함합니다.
 */
export async function getPosts({ page, limit, skip }) {
  const [items, total] = await prisma.$transaction([
    prisma.post.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        content: true,
        viewCount: true,
        createdAt: true,
        updatedAt: true,
        author: {
          select: authorSelect,
        },
        _count: {
          select: { comments: true },
        },
      },
    }),
    prisma.post.count(),
  ]);

  return {
    items: items.map((post) => ({
      id: post.id,
      title: post.title,
      content: post.content,
      viewCount: post.viewCount,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      authorId: post.author.id,
      authorName: post.author.name,
      authorRoles: post.author.roles,
      commentCount: post._count.comments,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * 게시글 상세 조회
 * - 조회수 1 증가
 * - 작성자 정보 + 댓글 목록(작성자 이름 포함) 반환
 */
export async function getPostById(id) {
  const exists = await prisma.post.findUnique({ where: { id } });

  if (!exists) {
    throw new AppError("게시글을 찾을 수 없습니다.", 404);
  }

  const post = await prisma.post.update({
    where: { id },
    data: { viewCount: { increment: 1 } },
    include: {
      author: { select: authorSelect },
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          author: { select: authorSelect },
        },
      },
    },
  });

  return {
    id: post.id,
    title: post.title,
    content: post.content,
    viewCount: post.viewCount,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    author: post.author,
    comments: post.comments.map((comment) => ({
      id: comment.id,
      content: comment.content,
      createdAt: comment.createdAt,
      authorId: comment.author.id,
      authorName: comment.author.name,
      authorRoles: comment.author.roles,
    })),
  };
}

/** 게시글 작성 (인증 사용자) */
export async function createPost(authorId, body) {
  const title = requireString(body.title, "제목");
  const content = requireString(body.content, "내용");

  const post = await prisma.post.create({
    data: {
      title,
      content,
      authorId,
    },
    include: {
      author: { select: authorSelect },
    },
  });

  return {
    id: post.id,
    title: post.title,
    content: post.content,
    viewCount: post.viewCount,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    author: post.author,
  };
}

/** 게시글 수정 (작성자 본인 — ownerMiddleware 선행) */
export async function updatePost(postId, body) {
  const data = {};

  if (body.title !== undefined) {
    data.title = requireString(body.title, "제목");
  }

  if (body.content !== undefined) {
    data.content = requireString(body.content, "내용");
  }

  if (Object.keys(data).length === 0) {
    throw new AppError("수정할 제목 또는 내용을 입력해 주세요.", 400);
  }

  const post = await prisma.post.update({
    where: { id: postId },
    data,
    include: {
      author: { select: authorSelect },
    },
  });

  return {
    id: post.id,
    title: post.title,
    content: post.content,
    viewCount: post.viewCount,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    author: post.author,
  };
}

/** 게시글 삭제 (작성자 본인 — ownerMiddleware 선행) */
export async function deletePost(postId) {
  await prisma.post.delete({ where: { id: postId } });
  return { message: "게시글이 삭제되었습니다." };
}
