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
