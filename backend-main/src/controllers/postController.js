import * as postService from "../services/postService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { parsePagination } from "../utils/validators.js";

/** GET /api/v1/posts */
export const listPosts = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req);
  const result = await postService.getPosts(pagination);

  res.json({
    success: true,
    data: result,
  });
});

/** GET /api/v1/posts/:id */
export const getPost = asyncHandler(async (req, res) => {
  const post = await postService.getPostById(req.params.id);

  res.json({
    success: true,
    data: post,
  });
});

/** POST /api/v1/posts/:id/views */
export const incrementView = asyncHandler(async (req, res) => {
  const result = await postService.incrementPostView(req.params.id);

  res.json({
    success: true,
    data: result,
  });
});

/** POST /api/v1/posts */
export const createPost = asyncHandler(async (req, res) => {
  const post = await postService.createPost(req.user.id, req.body, req.files);

  res.status(201).json({
    success: true,
    message: "게시글이 작성되었습니다.",
    data: post,
  });
});

/** PUT /api/v1/posts/:id */
export const updatePost = asyncHandler(async (req, res) => {
  const post = await postService.updatePost(
    req.params.id,
    req.body,
    req.files,
    req.post?.images ?? [],
  );

  res.json({
    success: true,
    message: "게시글이 수정되었습니다.",
    data: post,
  });
});

/** DELETE /api/v1/posts/:id */
export const deletePost = asyncHandler(async (req, res) => {
  const result = await postService.deletePost(
    req.params.id,
    req.post?.images ?? [],
  );

  res.json({
    success: true,
    ...result,
  });
});
