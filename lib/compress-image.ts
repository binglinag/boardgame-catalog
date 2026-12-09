/**
 * 浏览器端图片压缩（放进 FormData 之前）
 *
 * 为什么必须在浏览器先压：Next.js 15 的 Server Action 默认请求体只有 1MB，
 * 手机拍的照片普遍 3–8MB，在进入应用代码之前就被拒了，前端只能显示一句
 * 「上传失败，请重试」。这里把图压到 1MB 以内，链路才走得通。
 *
 * 约定：
 * - 最长边缩到 1600、转 WebP、质量 0.8 起步；仍超限就逐档降质量，
 *   再不够就降分辨率，确保低于 1MB
 * - GIF 不压：canvas 只会保留第一帧，动图会变静图
 * - PNG 的透明通道会保留（WebP 支持 alpha）
 * - 只产出压缩后的展示图，不另存原图
 */

/** Next.js 15 Server Action 默认请求体上限 */
export const CLIENT_MAX_BYTES = 1024 * 1024;

/** 目标体积：给 FormData 的其它字段和 multipart 边界留余量 */
const TARGET_BYTES = 900 * 1024;

/** 最长边（按顺序降档，最后一档仍超限就放弃） */
const EDGE_STEPS = [1600, 1280, 1024];

/** WebP 质量（按顺序降档） */
const QUALITY_STEPS = [0.8, 0.7, 0.6, 0.5, 0.4];

export type CompressOutcome =
  | { ok: true; file: File; compressed: boolean; before: number }
  | { ok: false; error: string };

/** HEIC / HEIF：iPhone 的默认格式，多数浏览器的 canvas 画不出来 */
function isHeic(file: File): boolean {
  const type = (file.type || "").toLowerCase();
  if (type.includes("heic") || type.includes("heif")) return true;
  return /\.(heic|heif)$/i.test(file.name || "");
}

function toWebpName(name: string): string {
  const base = (name || "image").replace(/\.[^.]+$/, "");
  return `${base}.webp`;
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));
}

/**
 * 把一张图压到 1MB 以内。
 * 成功返回可以直接放进 FormData 的 File；失败返回可以直接展示给用户的错误文案。
 */
export async function compressImageForUpload(file: File): Promise<CompressOutcome> {
  const before = file.size;

  // GIF：canvas 只会保留第一帧，动图会变静图 —— 原样上传
  if (file.type === "image/gif") {
    if (before > CLIENT_MAX_BYTES) {
      return {
        ok: false,
        error: `这张 GIF 有 ${(before / 1024 / 1024).toFixed(1)}MB，超过 1MB 上限。动图不能压缩（否则只剩第一帧），请先裁剪，或换一张静态图。`,
      };
    }
    return { ok: true, file, compressed: false, before };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode-failed"));
      el.src = objectUrl;
    });

    const naturalW = img.naturalWidth;
    const naturalH = img.naturalHeight;
    if (!naturalW || !naturalH) throw new Error("decode-failed");

    for (const edge of EDGE_STEPS) {
      // 本身比 edge 小就不放大
      const scale = Math.min(1, edge / Math.max(naturalW, naturalH));
      const w = Math.max(1, Math.round(naturalW * scale));
      const h = Math.max(1, Math.round(naturalH * scale));

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no-2d-context");

      // WebP 支持透明通道，PNG 的透明能保留
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      for (const quality of QUALITY_STEPS) {
        const blob = await canvasToBlob(canvas, quality);
        if (!blob) continue;
        if (blob.size <= TARGET_BYTES) {
          return {
            ok: true,
            file: new File([blob], toWebpName(file.name), {
              type: "image/webp",
              lastModified: Date.now(),
            }),
            compressed: true,
            before,
          };
        }
      }
    }

    return {
      ok: false,
      error: "这张图怎么压都超过 1MB，请换一张小一点的图。",
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "decode-failed" || msg === "no-2d-context") {
      if (isHeic(file)) {
        return {
          ok: false,
          error:
            "这是 HEIC / HEIF 格式（iPhone 默认），当前浏览器没法压缩它。请先转成 JPG 再上传，或者直接粘贴图片链接。",
        };
      }
      return {
        ok: false,
        error: "浏览器读不出这张图片，无法压缩。请换一张 JPG / PNG / WebP 再试。",
      };
    }
    return { ok: false, error: "压缩图片时出错了，请换一张图再试。" };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
