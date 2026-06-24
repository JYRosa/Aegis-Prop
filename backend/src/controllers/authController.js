import * as authService from "../services/authService.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/** POST /api/v1/auth/signup */
export const signup = asyncHandler(async (req, res) => {
  const result = await authService.signupUser(req.body);

  res.status(201).json({
    success: true,
    message: "회원가입이 완료되었습니다.",
    data: result,
  });
});

/** POST /api/v1/auth/login */
export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);

  res.json({
    success: true,
    message: "로그인에 성공했습니다.",
    data: result,
  });
});
