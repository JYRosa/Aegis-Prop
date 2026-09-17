import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/asyncHandler.js";
import { requireString } from "../utils/validators.js";
import {
  isOwnedImagePath,
  removeUploadedImages,
  toPublicImagePath,
} from "../utils/uploads.js";

/** 목록 조회 시 공통 작성자 선택 필드 */
const authorSelect = {
  id: true,
  nickname: true,
};

function parseKeepImages(raw, currentImages) {
  let keep = [];

  if (Array.isArray(raw)) {
    keep = raw;
  } else if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      keep = Array.isArray(parsed) ? parsed : [raw];
    } catch {
      keep = [raw];
    }
  }

  const allowed = new Set(currentImages ?? []);
  return keep.filter((item) => allowed.has(item) && isOwnedImagePath(item));
}

function mapUploadedFiles(files) {
  return (files ?? []).map((file) => toPublicImagePath(file.filename));
}

function toPostDto(post) {
  return {
    id: post.id,
    title: post.title,
    content: post.content,
    images: post.images ?? [],
    viewCount: post.viewCount,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    author: post.author,
  };
}

function toCommentDto(comment) {
  return {
    id: comment.id,
    content: comment.content,
    createdAt: comment.createdAt,
    parentId: comment.parentId ?? null,
    authorId: comment.author.id,
    authorName: comment.author.nickname,
  };
}

/**
 * 게시글 목록 조회 (최신순 + 페이징)
 * 작성자 닉네임을 포함합니다.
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
        images: true,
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
      images: post.images ?? [],
      viewCount: post.viewCount,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      authorId: post.author.id,
      authorName: post.author.nickname,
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
 * 게시글 상세 조회 (조회수는 증가시키지 않음)
 */
export async function getPostById(id) {
  const post = await prisma.post.findUnique({
    where: { id },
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

  if (!post) {
    throw new AppError("게시글을 찾을 수 없습니다.", 404);
  }

  return {
    ...toPostDto(post),
    comments: post.comments.map(toCommentDto),
  };
}

/** 상세 진입 시 조회수 1 증가 */
export async function incrementPostView(id) {
  const exists = await prisma.post.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!exists) {
    throw new AppError("게시글을 찾을 수 없습니다.", 404);
  }

  const post = await prisma.post.update({
    where: { id },
    data: { viewCount: { increment: 1 } },
    select: { viewCount: true },
  });

  return post;
}

/** 게시글 작성 (인증 사용자) */
export async function createPost(authorId, body, files = []) {
  const title = requireString(body.title, "제목");
  const content = requireString(body.content, "내용");
  const images = mapUploadedFiles(files);

  const post = await prisma.post.create({
    data: {
      title,
      content,
      images,
      authorId,
    },
    include: {
      author: { select: authorSelect },
    },
  });

  return toPostDto(post);
}

/** 게시글 수정 (작성자 본인 — ownerMiddleware 선행) */
export async function updatePost(postId, body, files = [], currentImages = []) {
  const data = {};

  if (body.title !== undefined) {
    data.title = requireString(body.title, "제목");
  }

  if (body.content !== undefined) {
    data.content = requireString(body.content, "내용");
  }

  const keepImages = parseKeepImages(body.keepImages, currentImages);
  const uploaded = mapUploadedFiles(files);
  data.images = [...keepImages, ...uploaded];

  if (data.images.length > 5) {
    await removeUploadedImages(uploaded);
    throw new AppError("이미지는 최대 5장까지 첨부할 수 있습니다.", 400);
  }

  const removed = (currentImages ?? []).filter((url) => !keepImages.includes(url));
  await removeUploadedImages(removed);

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

  return toPostDto(post);
}

/** 게시글 삭제 (작성자 본인 — ownerMiddleware 선행) */
export async function deletePost(postId, currentImages = []) {
  await prisma.post.delete({ where: { id: postId } });
  await removeUploadedImages(currentImages);
  return { message: "게시글이 삭제되었습니다." };
}
