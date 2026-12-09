"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

/** 粘贴目标：封面 / 相关图片 */
export type PasteTarget = "cover" | "gallery";

/** 上传器注册进来的处理函数，收到剪贴板里的全部图片文件 */
type PasteHandler = (files: File[]) => void;

interface PasteTargetContextValue {
  /** 当前生效的粘贴目标（已按注册表修正） */
  active: PasteTarget;
  /** 用户手动选中的目标 */
  setActive: (target: PasteTarget) => void;
  /** 上传器挂载时注册处理函数，卸载时传 null 注销 */
  register: (target: PasteTarget, fn: PasteHandler | null) => void;
}

const PasteTargetContext = createContext<PasteTargetContextValue | null>(null);

/**
 * 全页唯一的粘贴监听
 *
 * 以前封面那个上传器自己在 document 上监听 paste，相关图片那个故意不监听
 * （两个都监听会让一次粘贴传到两个地方）。结果就是 Ctrl+V 永远只能进封面。
 *
 * 现在改成：监听只有这一个，粘给谁由「当前选中的上传区」决定。
 * 默认选中封面，保持原来的习惯。
 *
 * 选中方式有三种（互相叠加，都不会弹文件选择框）：
 * - **鼠标移进上传区**（主路径）：想粘到哪就把鼠标移过去，不用点。
 *   用 hover 而非 click 是因为点 dropzone / 「添加图片」会弹文件框，
 *   得先关掉才能粘，凭空多一步。
 * - 点击上传区
 * - 键盘聚焦上传区（触屏没有 hover，靠这条）
 *
 *
 * Provider 自己不上传，只转发——上传逻辑（压缩、密码、错误文案）仍在各自上传器里。
 */
export function PasteTargetProvider({ children }: { children: React.ReactNode }) {
  // 用户手动选中的目标
  const [selected, setSelected] = useState<PasteTarget>("cover");
  // 注册表：target -> 处理函数。用 ref 存函数，避免处理函数身份变化时反复注销
  const handlersRef = useRef<Record<PasteTarget, PasteHandler | null>>({
    cover: null,
    gallery: null,
  });
  // 注册状态用 state 存一份，只为让高亮样式跟着重新渲染
  const [registered, setRegistered] = useState<Record<PasteTarget, boolean>>({
    cover: false,
    gallery: false,
  });

  const register = useCallback((target: PasteTarget, fn: PasteHandler | null) => {
    handlersRef.current[target] = fn;
    setRegistered((prev) =>
      prev[target] === (fn !== null) ? prev : { ...prev, [target]: fn !== null },
    );
  }, []);

  // 实际生效的目标：选中的那个没注册（比如新增页 Notion 字段里没有封面列，
  // 压根没渲染 ImageUploader），就落到另一个
  const active: PasteTarget = registered[selected]
    ? selected
    : registered.gallery
      ? "gallery"
      : "cover";

  // 监听里要读最新的 selected / registered，放进 ref 免得反复重挂监听
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;

      const files: File[] = [];
      for (const item of Array.from(items)) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }

      // 剪贴板里没有图片：不拦截，文字和链接照常粘进输入框
      if (files.length === 0) return;

      const fn = handlersRef.current[activeRef.current];
      // 没有任何上传器接管（比如粘贴发生在别的页面）也不拦截
      if (!fn) return;

      e.preventDefault();
      fn(files);
    }

    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  const value = useMemo<PasteTargetContextValue>(
    () => ({ active, setActive: setSelected, register }),
    [active, register],
  );

  return (
    <PasteTargetContext.Provider value={value}>
      {children}
    </PasteTargetContext.Provider>
  );
}

/**
 * 上传器用这个拿 Context
 *
 * 没有 Provider 时返回 null——上传器照常能用（点击 / 拖拽 / 链接），
 * 只是没有 Ctrl+V 和选中高亮。这样组件不会因为漏包 Provider 就崩。
 */
export function usePasteTarget(): PasteTargetContextValue | null {
  return useContext(PasteTargetContext);
}
