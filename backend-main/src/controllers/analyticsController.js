import * as analyticsService from "../services/analyticsService.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/** POST /api/v1/analytics/events */
export const createEvent = asyncHandler(async (req, res) => {
  await analyticsService.recordAnalyticsEvent(req.body);
  res.status(201).json({ success: true });
});
