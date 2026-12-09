"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { uploadGameImage } from "@/app/actions/upload";
import { compressImageForUpload } from "@/lib/compress-image";
import { usePasteTarget } from "@/components/paste-target";

/**
 * 多图上传器（相关图片 / 图集）
 *
 * 与封面的 ImageUploader 的区别：
 * - 一次可以选多张，串行上传，逐张写入
 * - 保留「粘贴链接」入口，外部直链（BGG 图床等）仍然能加进来
 *
 * Ctrl+V 不再是「故意不监听」：全页只有一个粘贴监听
 * （`components/paste-target.tsx`），点一下这个区域把粘贴目标切过来，
 * 之后 Ctrl+V 的图片就追加到这里；点回封面区又切回去。
 */
export default function MultiImageUploader({
  urls,
  onChange,
  password,
  nameHint = "gallery",
}: {
  urls: string[];
  onChange: (urls: string[]) => void;
  password: string;
  nameHint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");

  const pasteTarget = usePasteTarget();
  const register = pasteTarget?.register;
  const isActive = pasteTarget?.active === "gallery";

  const handleFiles = useCallback(
    async (files: File[]) => {
      setError("");
      const images = files.filter((f) => f.type.startsWith("image/"));
      if (images.length === 0) {
        setError("只能上传图片文件");
        return;
      }
      const pw = password.trim();
      if (!pw) {
        setError("请先在上方输入管理员密码，再上传图片");
        return;
      }

      const added: string[] = [];
      setProgress({ done: 0, total: images.length });

      // 串行上传：并行容易撞上 Vercel Blob 的限流，也让进度显示有意义
      for (const [i, file] of images.entries()) {
        try {
          // 先在浏览器压到 1MB 以内：Server Action 的请求体上限就是 1MB，
          // 手机原图（3–8MB）不压的话在进入服务端之前就被拒了。
          const compressed = await compressImageForUpload(file);
          if (!compressed.ok) {
            setError(compressed.error);
            setProgress({ done: i + 1, total: images.length });
            continue;
          }

          const fd = new FormData();
          fd.append("password", pw);
          fd.append("file", compressed.file);
          fd.append("nameHint", nameHint);
          const res = await uploadGameImage(fd);
          if (res.success && res.url) added.push(res.url);
          else setError(res.message);
        } catch {
          setError("上传失败，请重试");
        }
        setProgress({ done: i + 1, total: images.length });
      }

      setProgress(null);
      if (added.length > 0) onChange([...urls, ...added]);
    },
    [password, nameHint, onChange, urls]
  );

  // 向统一的粘贴监听注册自己：一次粘多张就全部追加，按剪贴板顺序串行上传
  const handleFilesRef = useRef(handleFiles);
  useEffect(() => {
    handleFilesRef.current = handleFiles;
  }, [handleFiles]);

  useEffect(() => {
    if (!register) return;
    register("gallery", (files) => {
      if (files.length > 0) void handleFilesRef.current(files);
    });
    return () => register("gallery", null);
  }, [register]);

  function removeAt(index: number) {
    onChange(urls.filter((_, i) => i !== index));
  }

  function addLink() {
    const v = link.trim();
    if (!v) return;
    if (!/^https?:\/\//i.test(v)) {
      setError("链接需要以 http:// 或 https:// 开头");
      return;
    }
    if (urls.includes(v)) {
      setError("这张已经在列表里了");
      return;
    }
    onChange([...urls, v]);
    setLink("");
    setError("");
  }

  const uploading = progress !== null;

  return (
    <div
      // 鼠标移进来就选中：想 Ctrl+V 不用先点一下
      // （点「添加图片」会弹文件框，得先关掉才能粘，多一步）
      onMouseEnter={() => pasteTarget?.setActive("gallery")}
      onClick={() => pasteTarget?.setActive("gallery")}
      onFocus={() => pasteTarget?.setActive("gallery")}
      className={`space-y-2.5 rounded-xl transition-shadow ${
        isActive ? "outline outline-1 outline-accent-500/60 outline-offset-[6px]" : ""
      }`}
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(Array.from(e.dataTransfer.files ?? []));
        }}
        className={`grid grid-cols-3 sm:grid-cols-4 gap-2 rounded-md transition-colors ${
          dragging ? "bg-accent-50 dark:bg-accent-900/20" : ""
        }`}
      >
        {urls.map((url, i) => (
          <div
            key={`${url}-${i}`}
            className="relative aspect-[4/3] rounded-md overflow-hidden border border-line dark:border-gray-600 bg-paper-deep dark:bg-gray-700/30"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`相关图片 ${i + 1}`} className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => removeAt(i)}
              className="absolute top-1 right-1 w-5 h-5 flex items-center justify-center
                rounded-full bg-black/55 text-white text-[11px] leading-none
                hover:bg-black/75 transition-colors"
              title="移除这张"
              aria-label={`移除第 ${i + 1} 张`}
            >
              ✕
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={() => !uploading && inputRef.current?.click()}
          disabled={uploading}
          className={`aspect-[4/3] rounded-md border-2 border-dashed flex flex-col items-center justify-center gap-1
            transition-colors text-[11.5px] ${
              dragging
                ? "border-accent-500 text-accent-700 dark:text-accent-300"
                : "border-line dark:border-gray-600 text-ink-3 dark:text-gray-500 hover:border-accent-400 hover:text-accent-700 dark:hover:text-accent-300"
            } ${uploading ? "opacity-70 cursor-wait" : ""}`}
        >
          {uploading ? (
            <>
              <span className="inline-block w-3.5 h-3.5 border-2 border-accent-600 border-t-transparent rounded-full animate-spin" />
              <span className="tnum">
                {progress.done}/{progress.total}
              </span>
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" viewBox="0 0 24 24">
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>添加图片</span>
            </>
          )}
        </button>
      </div>

      <p className="text-[11px] text-ink-3 dark:text-gray-500">
        鼠标移到这个区域后，可直接 Ctrl+V 粘贴图片。点「添加图片」可多选，也可以把文件拖进这个区域。上传前会自动压缩。
      </p>
      {isActive && (
        <p className="text-[11px] text-accent-700 dark:text-accent-300">
          Ctrl+V 会粘贴到这里
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length > 0) void handleFiles(files);
          e.target.value = "";
        }}
      />

      {/* 外部直链兜底：BGG 图床之类的链接直接粘进来 */}
      <details className="group">
        <summary className="cursor-pointer list-none text-[11.5px] text-accent-700 dark:text-accent-300 hover:underline">
          <span className="group-open:hidden">或粘贴图片链接 ▾</span>
          <span className="hidden group-open:inline">收起 ▴</span>
        </summary>
        <div className="mt-1.5 flex items-center gap-2">
          <input
            type="url"
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              setError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addLink();
              }
            }}
            placeholder="https://..."
            className="r-input flex-1 px-3 py-2 rounded border border-line dark:border-gray-600
              bg-white dark:bg-gray-800 text-ink dark:text-gray-100
              placeholder:text-ink-3 dark:placeholder:text-gray-500 text-[12.5px]
              focus:outline-none focus:border-accent-500"
          />
          <button
            type="button"
            onClick={addLink}
            className="px-3 py-2 rounded border border-line-strong dark:border-gray-600
              text-[12.5px] text-ink-2 dark:text-gray-400
              hover:border-accent-500 hover:text-accent-700 dark:hover:text-accent-300
              transition-colors"
          >
            添加
          </button>
        </div>
      </details>

      {error && <p className="text-[11.5px] text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
