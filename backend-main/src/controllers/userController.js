import * as userService from "../services/userService.js";
import * as specialTermService from "../services/specialTermService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { parsePagination } from "../utils/validators.js";

/** GET /api/v1/users/me — 내 프로필 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.user.id);

  res.json({
    success: true,
    data: user,
  });
});

/** PATCH /api/v1/users/me — 내 닉네임 변경 */
export const updateMe = asyncHandler(async (req, res) => {
  const user = await userService.updateNickname(req.user.id, req.body);

  res.json({
    success: true,
    message: "닉네임이 변경되었습니다.",
    data: user,
  });
});

/** GET /api/v1/users/me/posts — 내가 작성한 게시글 */
export const listMyPosts = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req, { defaultLimit: 5, maxLimit: 20 });
  const result = await userService.getMyPosts(req.user.id, pagination);

  res.json({
    success: true,
    data: result,
  });
});

/** GET /api/v1/users/me/analyses — 완료된 내 계약서 분석 목록 */
export const listMyAnalyses = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req, { defaultLimit: 5, maxLimit: 20 });
  const result = await specialTermService.getMyAnalyses(
    req.user.id,
    pagination,
  );

  res.json({
    success: true,
    data: result,
  });
});

/** GET /api/v1/users/me/analyses/:id — 완료된 내 계약서 분석 상세 */
export const getMyAnalysis = asyncHandler(async (req, res) => {
  const result = await specialTermService.getMyAnalysisById(
    req.user.id,
    req.params.id,
  );

  res.json({
    success: true,
    data: result,
  });
});

/** DELETE /api/v1/users/me — 회원 탈퇴 */
export const deleteMe = asyncHandler(async (req, res) => {
  const result = await userService.deleteCurrentUser(req.user.id);

  res.json({
    success: true,
    ...result,
  });
});