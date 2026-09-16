import { Router } from "express";
import * as postController from "../controllers/postController.js";
import * as commentController from "../controllers/commentController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { verifyPostAuthor } from "../middlewares/ownerMiddleware.js";

const router = Router();

// GET /api/v1/posts — 전체 목록 (페이징)
router.get("/", postController.listPosts);

// GET /api/v1/posts/:id — 상세 (조회수 증가 + 댓글 포함)
router.get("/:id", postController.getPost);

// POST /api/v1/posts — 작성 (JWT 필수)
router.post("/", authMiddleware, postController.createPost);

// PUT /api/v1/posts/:id — 수정 (JWT + 작성자 본인)
router.put(
  "/:id",
  authMiddleware,
  verifyPostAuthor,
  postController.updatePost,
);

// DELETE /api/v1/posts/:id — 삭제 (JWT + 작성자 본인)
router.delete(
  "/:id",
  authMiddleware,
  verifyPostAuthor,
  postController.deletePost,
);

// POST /api/v1/posts/:postId/comments — 댓글 작성 (JWT 필수)
router.post(
  "/:postId/comments",
  authMiddleware,
  commentController.createComment,
);

export default router;
