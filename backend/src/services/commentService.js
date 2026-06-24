import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/asyncHandler.js";
import { requireString } from "../utils/validators.js";

const authorSelect = {
  id: true,
  name: true,
  roles: true,
};

/**
 * 특정 게시글에 댓글 작성
 * - 게시글 존재 여부 확인 후 생성
 */
export async function createComment(postId, authorId, body) {
  const content = requireString(body.content, "댓글 내용");

  const post = await prisma.post.findUnique({ where: { id: postId } });

  if (!post) {
    throw new AppError("게시글을 찾을 수 없습니다.", 404);
  }

  const comment = await prisma.comment.create({
    data: {
      content,
      postId,
      authorId,
    },
    include: {
      author: { select: authorSelect },
    },
  });

  return {
    id: comment.id,
    content: comment.content,
    createdAt: comment.createdAt,
    postId: comment.postId,
    author: comment.author,
  };
}

/** 댓글 삭제 (작성자 본인 — ownerMiddleware 선행) */
export async function deleteComment(commentId) {
  await prisma.comment.delete({ where: { id: commentId } });
  return { message: "댓글이 삭제되었습니다." };
}
