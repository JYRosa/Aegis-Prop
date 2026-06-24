import { Router } from "express";
import * as commentController from "../controllers/commentController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { verifyCommentAuthor } from "../middlewares/ownerMiddleware.js";

const router = Router();

// DELETE /api/v1/comments/:id — 댓글 삭제 (JWT + 작성자 본인)
router.delete(
  "/:id",
  authMiddleware,
  verifyCommentAuthor,
  commentController.deleteComment,
);

export default router;
