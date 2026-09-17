import { Router } from "express";
import * as postController from "../controllers/postController.js";
import * as commentController from "../controllers/commentController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { verifyPostAuthor } from "../middlewares/ownerMiddleware.js";
import { uploadPostImages } from "../middlewares/uploadMiddleware.js";

const router = Router();

router.get("/", postController.listPosts);
router.get("/:id", postController.getPost);
router.post("/:id/views", postController.incrementView);

router.post(
  "/",
  authMiddleware,
  uploadPostImages,
  postController.createPost,
);

router.put(
  "/:id",
  authMiddleware,
  verifyPostAuthor,
  uploadPostImages,
  postController.updatePost,
);

router.delete(
  "/:id",
  authMiddleware,
  verifyPostAuthor,
  postController.deletePost,
);

router.post(
  "/:postId/comments",
  authMiddleware,
  commentController.createComment,
);

export default router;
