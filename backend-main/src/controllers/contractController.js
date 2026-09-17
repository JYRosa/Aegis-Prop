import * as contractAnalyzeService from "../services/contractAnalyzeService.js";
import * as specialTermService from "../services/specialTermService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { parsePagination } from "../utils/validators.js";

/** POST /api/v1/contracts/analyze */
export const analyzeContract = asyncHandler(async (req, res) => {
  const data = await contractAnalyzeService.analyzeAndSaveSpecialTerms(
    req.user.id,
    req,
  );

  res.json({
    success: true,
    data,
  });
});

/** GET /api/v1/contracts/special-terms */
export const listMySpecialTerms = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req);
  const result = await specialTermService.getMySpecialTerms(
    req.user.id,
    pagination,
  );

  res.json({
    success: true,
    data: result,
  });
});
