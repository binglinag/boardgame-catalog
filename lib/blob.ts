/**
 * Vercel Blob 图片存储
 * 将 BGG/Notion 外部图片转存到 Vercel Blob，获得稳定的 URL + CDN 加速
 */
import { put } from "@vercel/blob";

const BLOB_PREFIX = "covers"; // Blob 存储中的目录前缀

/**
 * 找 Blob 读写 token
 * Vercel 创建 store 时用「自定义前缀」生成变量名（如 COVERS_READ_WRITE_TOKEN），
 * 所以不能只认 BLOB_READ_WRITE_TOKEN，扫一遍所有 *_READ_WRITE_TOKEN
 */
function resolveBlobToken(): string | undefined {
  const primary = process.env.BLOB_READ_WRITE_TOKEN;
  if (primary) return primary;

  for (const [key, value] of Object.entries(process.env)) {
    if (key.endsWith("_READ_WRITE_TOKEN") && value) return value;
  }
  return undefined;
}

/** 是否配置了任一 Blob token（供 Server Action 做前置检查） */
export function hasBlobToken(): boolean {
  return !!resolveBlobToken();
}

/** 下载外部图片并上传到 Vercel Blob，返回 Blob URL */
export async function uploadCoverToBlob(
  imageUrl: string,
  gameTitle: string,
): Promise<string | null> {
  const token = resolveBlobToken();
  if (!token) {
    console.error("[Blob] 缺少 *_READ_WRITE_TOKEN 环境变量");
    return null;
  }

  try {
    // 1. 下载图片
    const res = await fetch(imageUrl, {
      headers: { "User-Agent": "BoardGameCatalog/1.0" },
    });
    if (!res.ok) return null;

    const contentType = res.headers.get("content-type") ?? "image/jpeg";
    const buffer = await res.arrayBuffer();

    // 2. 生成安全文件名
    const ext = contentType.includes("png") ? "png" : "jpg";
    const safeName = gameTitle
      .replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]/g, "_")
      .slice(0, 60);
    const pathname = `${BLOB_PREFIX}/${safeName}.${ext}`;

    // 3. 上传到 Vercel Blob（同名覆盖）
    const blob = await put(pathname, buffer, {
      access: "public",
      contentType,
      addRandomSuffix: false,
      token,
    });

    return blob.url;
  } catch (err) {
    console.error("[Blob] upload failed:", err instanceof Error ? err.message : err);
    return null;
  }
}

/** 单张图片体积上限（服务端兜底检查，正常情况下浏览器已压到 1MB 以内） */
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

export const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

/**
 * 上传用户选择的图片文件（点击上传 / 拖拽 / 粘贴剪贴板图片）
 *
 * **服务端不做压缩**：浏览器端已经在 `lib/compress-image.ts` 里压到 1MB 以内
 * （最长边 1600、转 WebP）。这里原样存进 Blob。
 *
 * 为什么不用 sharp 再兜底压一次：sharp 是 Node 原生模块（依赖 child_process / fs），
 * 而 Next.js 会把所有 Server Action 打成**同一个 edge bundle**
 * （export.ts / upload.ts / games.ts 在同一批）。一旦这里引入 sharp，
 * 整个 bundle 构建失败，报 `UnhandledSchemeError: Reading from "node:child_process"`。
 * 要用 sharp 就得把 app/new 和 app/[slug]/edit 从 edge 改成 nodejs runtime，
 * 那是另一个取舍，当前不做。
 *
 * 文件名带时间戳后缀，避免同名覆盖。
 */
export async function uploadImageFile(
  file: File,
  nameHint = "cover",
): Promise<{ url: string | null; error?: string }> {
  if (!file.type.startsWith("image/")) {
    return { url: null, error: `不支持的文件类型: ${file.type || "未知"}` };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      url: null,
      error: `图片 ${(file.size / 1024 / 1024).toFixed(1)}MB，超过 ${MAX_IMAGE_BYTES / 1024 / 1024}MB 上限`,
    };
  }

  const token = resolveBlobToken();
  if (!token) {
    return {
      url: null,
      error: "未找到 Blob 读写 token，请在 Vercel 创建 Blob Store 并勾选 read-write token",
    };
  }

  try {
    const ext = EXT_BY_TYPE[file.type] ?? "jpg";
    const safeName =
      nameHint.replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]/g, "_").slice(0, 60) || "cover";
    const pathname = `${BLOB_PREFIX}/${safeName}-${Date.now().toString(36)}.${ext}`;

    const blob = await put(pathname, file, {
      access: "public",
      contentType: file.type,
      addRandomSuffix: false,
      token,
    });

    return { url: blob.url };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Blob] uploadImageFile failed:", msg);
    return { url: null, error: `上传失败: ${msg}` };
  }
}
