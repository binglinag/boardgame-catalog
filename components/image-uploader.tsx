"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { uploadGameImage } from "@/app/actions/upload";
import { compressImageForUpload } from "@/lib/compress-image";
import { usePasteTarget } from "@/components/paste-target";

const inputCls =
  "r-input w-full px-3.5 py-2.5 rounded-xl border border-line dark:border-gray-600 " +
  "bg-white dark:bg-gray-800 text-ink dark:text-gray-100 " +
  "placeholder:text-ink-3 dark:placeholder:text-gray-500 text-[12.5px] " +
  "focus:ring-2 focus:ring-accent-600/15 focus:border-accent-500 " +
  "outline-none transition-colors";

interface Props {
  /** 当前图片 URL */
  value: string;
  /** 上传成功或手填后回传 URL */
  onChange: (url: string) => void;
  /** 管理员密码，上传需要 */
  password: string;
  /** 文件名提示，最终存成 covers/{nameHint}-xxx.jpg */
  nameHint?: string;
  /**
   * 不显示内置的预览缩略图
   * 编辑页右侧已经有一张大预览，再放一个小图就重复了；
   * 这种情况下"移除封面"由调用方自己给入口
   */
  hidePreview?: boolean;
}

/**
 * 图片上传器：点击选择 / 拖拽 / Ctrl+V 粘贴剪贴板图片
 * 上传到 Vercel Blob 后把 URL 写回表单字段
 *
 * Ctrl+V 由 `components/paste-target.tsx` 的 Provider 统一监听，
 * 这里只负责注册自己的处理函数，并把「当前选中」切到自己身上。
 */
export default function ImageUploader({
  value,
  onChange,
  password,
  nameHint = "cover",
  hidePreview = false,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  const pasteTarget = usePasteTarget();
  const register = pasteTarget?.register;
  const isActive = pasteTarget?.active === "cover";

  const handleFile = useCallback(
    async (file: File) => {
      setError("");

      const pw = password.trim();
      if (!pw) {
        setError("请先在上方输入管理员密码，再上传图片");
        return;
      }
      if (!file.type.startsWith("image/")) {
        setError("只能上传图片文件");
        return;
      }

      setUploading(true);
      try {
        // 先在浏览器压到 1MB 以内：Server Action 的请求体上限就是 1MB，
        // 手机原图（3–8MB）不压的话在进入服务端之前就被拒了。
        const compressed = await compressImageForUpload(file);
        if (!compressed.ok) {
          setError(compressed.error);
          return;
        }

        const fd = new FormData();
        fd.append("password", pw);
        fd.append("file", compressed.file);
        fd.append("nameHint", nameHint);
        const res = await uploadGameImage(fd);
        if (res.success && res.url) {
          onChange(res.url);
        } else {
          setError(res.message);
        }
      } catch {
        setError("上传失败，请重试");
      } finally {
        setUploading(false);
      }
    },
    [password, nameHint, onChange],
  );

  // 向统一的粘贴监听注册自己：粘贴多张时只取第一张（和以前一致）
  const handleFileRef = useRef(handleFile);
  useEffect(() => {
    handleFileRef.current = handleFile;
  }, [handleFile]);

  useEffect(() => {
    if (!register) return;
    register("cover", (files) => {
      const file = files[0];
      if (file) void handleFileRef.current(file);
    });
    return () => register("cover", null);
  }, [register]);

  return (
    <div
      // 鼠标移进来就选中：想 Ctrl+V 不用先点一下（点 dropzone 会弹文件框）
      onMouseEnter={() => pasteTarget?.setActive("cover")}
      onClick={() => pasteTarget?.setActive("cover")}
      onFocus={() => pasteTarget?.setActive("cover")}
      className={`space-y-2.5 rounded-xl transition-shadow ${
        isActive ? "outline outline-1 outline-accent-500/60 outline-offset-[6px]" : ""
      }`}
    >
      {value && !hidePreview && (
        <div className="relative w-28 aspect-[4/5] rounded-xl overflow-hidden border border-line dark:border-gray-600 bg-paper-deep dark:bg-gray-700/30">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="封面预览" className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={() => onChange("")}
            className="absolute top-1 right-1 w-5 h-5 flex items-center justify-center
              rounded-full bg-black/55 text-white text-[11px] leading-none
              hover:bg-black/75 transition-colors"
            title="移除封面"
          >
            ✕
          </button>
        </div>
      )}

      <div
        onClick={() => !uploading && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void handleFile(file);
        }}
        className={`cursor-pointer rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors ${
          dragging
            ? "border-accent-400 bg-accent-50/70 dark:bg-accent-900/20"
            : isActive
              ? "border-accent-500 bg-accent-50/40 dark:bg-accent-900/10"
              : "border-line dark:border-gray-600 hover:border-accent-400 hover:bg-accent-50/40 dark:hover:bg-accent-900/10"
        } ${uploading ? "opacity-70 cursor-wait" : ""}`}
      >
        {uploading ? (
          <p className="text-[12.5px] text-accent-700 dark:text-accent-300">
            <span className="inline-block w-3.5 h-3.5 mr-1.5 align-[-2px] border-2 border-accent-600 border-t-transparent rounded-full animate-spin" />
            上传中...
          </p>
        ) : (
          <>
            <p className="text-[12.5px] text-ink-2 dark:text-gray-300">
              点击选择图片 · 拖拽到这里 · 或直接{" "}
              <kbd className="px-1.5 py-0.5 rounded border border-line dark:border-gray-600 text-[11px]">
                Ctrl+V
              </kbd>{" "}
              粘贴
            </p>
            <p className="text-[11px] text-ink-3 dark:text-gray-500 mt-1">
              支持 JPG / PNG / WebP / GIF，上传前会自动压缩
            </p>
            {isActive && (
              <p className="text-[11px] text-accent-700 dark:text-accent-300 mt-1">
                Ctrl+V 会粘贴到这里
              </p>
            )}
          </>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
      />

      <input
        type="url"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="也可以直接粘贴图片链接 https://..."
        className={inputCls}
      />

      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
