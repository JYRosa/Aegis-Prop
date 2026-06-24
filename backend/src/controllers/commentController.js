import * as commentService from "../services/commentService.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/** POST /api/v1/posts/:postId/comments */
export const createComment = asyncHandler(async (req, res) => {
  const comment = await commentService.createComment(
    req.params.postId,
    req.user.id,
    req.body,
  );

  res.status(201).json({
    success: true,
    message: "댓글이 작성되었습니다.",
    data: comment,
  });
});

/** DELETE /api/v1/comments/:id */
export const deleteComment = asyncHandler(async (req, res) => {
  const result = await commentService.deleteComment(req.params.id);

  res.json({
    success: true,
    ...result,
  });
});
