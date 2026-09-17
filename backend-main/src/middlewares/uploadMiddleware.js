import path from "node:path";
import multer from "multer";
import { AppError } from "../utils/asyncHandler.js";
import {
  ensurePostUploadsDir,
  postUploadsDir,
} from "../utils/uploads.js";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
]);

const storage = multer.diskStorage({
  destination: async (_req, _file, cb) => {
    try {
      await ensurePostUploadsDir();
      cb(null, postUploadsDir);
    } catch (err) {
      cb(err);
    }
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic"].includes(ext)
      ? ext
      : ".jpg";
    cb(null, `${Date.now()}-${Math.random().toString(16).slice(2)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_TYPES.has(file.mimetype) && !file.mimetype.startsWith("image/")) {
      cb(new AppError("이미지 파일만 첨부할 수 있습니다.", 400));
      return;
    }
    cb(null, true);
  },
});

/** POST/PUT 게시글의 images 필드 (최대 5장) */
export function uploadPostImages(req, res, next) {
  upload.array("images", 5)(req, res, (err) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof AppError) {
      next(err);
      return;
    }

    if (err.code === "LIMIT_FILE_SIZE") {
      next(new AppError("이미지 한 장당 최대 5MB까지 첨부할 수 있습니다.", 400));
      return;
    }

    if (err.code === "LIMIT_FILE_COUNT") {
      next(new AppError("이미지는 최대 5장까지 첨부할 수 있습니다.", 400));
      return;
    }

    next(new AppError(err.message || "이미지 업로드에 실패했습니다.", 400));
  });
}
