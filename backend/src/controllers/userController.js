import * as userService from "../services/userService.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/** GET /api/v1/users/me — 내 프로필 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.user.id);

  res.json({
    success: true,
    data: user,
  });
});

/** PATCH /api/v1/users/me/roles — 역할 추가 */
export const addRoles = asyncHandler(async (req, res) => {
  const result = await userService.addRolesToUser(req.user.id, req.body.roles);

  res.json({
    success: true,
    message: "역할이 추가되었습니다.",
    data: result,
  });
});
