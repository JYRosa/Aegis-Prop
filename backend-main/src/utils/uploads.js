import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const backendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

export const uploadsRoot = path.join(backendRoot, "uploads");
export const postUploadsDir = path.join(uploadsRoot, "posts");

export async function ensurePostUploadsDir() {
  await fs.mkdir(postUploadsDir, { recursive: true });
}

export function toPublicImagePath(filename) {
  return `/uploads/posts/${filename}`;
}

export function isOwnedImagePath(publicPath) {
  return (
    typeof publicPath === "string" &&
    publicPath.startsWith("/uploads/posts/") &&
    !publicPath.includes("..")
  );
}

export async function removeUploadedImages(publicPaths) {
  await Promise.all(
    (publicPaths ?? [])
      .filter(isOwnedImagePath)
      .map((publicPath) =>
        fs
          .unlink(path.join(postUploadsDir, path.basename(publicPath)))
          .catch(() => {}),
      ),
  );
}
