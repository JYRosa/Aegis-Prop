import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/asyncHandler.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * 게시글 수정·삭제 전 작성자 본인 여부를 검증합니다.
 * 검증 통과 시 req.post에 게시글 엔티티를 첨부합니다.
 */
export const verifyPostAuthor = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  const post = await prisma.post.findUnique({ where: { id } });

  if (!post) {
    throw new AppError("게시글을 찾을 수 없습니다.", 404);
  }

  if (post.authorId !== req.user.id) {
    throw new AppError("본인이 작성한 게시글만 수정·삭제할 수 있습니다.", 403);
  }

  req.post = post;
  next();
});

/**
 * 댓글 삭제 전 작성자 본인 여부를 검증합니다.
 * 검증 통과 시 req.comment에 댓글 엔티티를 첨부합니다.
 */
export const verifyCommentAuthor = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  const comment = await prisma.comment.findUnique({ where: { id } });

  if (!comment) {
    throw new AppError("댓글을 찾을 수 없습니다.", 404);
  }

  if (comment.authorId !== req.user.id) {
    throw new AppError("본인이 작성한 댓글만 삭제할 수 있습니다.", 403);
  }

  req.comment = comment;
  next();
});
