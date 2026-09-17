import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/asyncHandler.js";
import { requireString } from "../utils/validators.js";

const authorSelect = {
  id: true,
  nickname: true,
};

function toCommentDto(comment) {
  return {
    id: comment.id,
    content: comment.content,
    createdAt: comment.createdAt,
    postId: comment.postId,
    parentId: comment.parentId ?? null,
    authorId: comment.author.id,
    authorName: comment.author.nickname,
  };
}

/**
 * 특정 게시글에 댓글 또는 대댓글 작성 (깊이 제한 없음)
 */
export async function createComment(postId, authorId, body) {
  const content = requireString(body.content, "댓글 내용");
  const parentId =
    typeof body.parentId === "string" && body.parentId.trim()
      ? body.parentId.trim()
      : null;

  const post = await prisma.post.findUnique({ where: { id: postId } });

  if (!post) {
    throw new AppError("게시글을 찾을 수 없습니다.", 404);
  }

  if (parentId) {
    const parent = await prisma.comment.findUnique({ where: { id: parentId } });

    if (!parent) {
      throw new AppError("답글을 달 댓글을 찾을 수 없습니다.", 404);
    }

    if (parent.postId !== postId) {
      throw new AppError("다른 게시글의 댓글에는 답글을 달 수 없습니다.", 400);
    }
  }

  const comment = await prisma.comment.create({
    data: {
      content,
      postId,
      authorId,
      parentId,
    },
    include: {
      author: { select: authorSelect },
    },
  });

  return toCommentDto(comment);
}

/** 댓글 삭제 (작성자 본인 — ownerMiddleware 선행) */
export async function deleteComment(commentId) {
  await prisma.comment.delete({ where: { id: commentId } });
  return { message: "댓글이 삭제되었습니다." };
}
