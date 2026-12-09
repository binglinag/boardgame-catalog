"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

interface Props {
  /** 相关图片 URL 列表 */
  images: string[];
  /** 桌游名，用于 alt 与预览层的无障碍标签 */
  title: string;
}

/**
 * 相关图片展示：缩略图网格 + 当前页大图预览
 *
 * 以前这里是 <a target="_blank">，点一下开新标签页看原图，
 * 看完要切回去，滚动位置也丢了。改成当前页弹层。
 *
 * 预览层要盖住页面底部固定栏（z-30），所以用 z-50。
 */
export default function ImageGallery({ images, title }: Props) {
  // null = 关闭；数字 = 当前显示第几张
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  // 记住是被哪张缩略图点开的，关闭后把焦点还回去
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const isOpen = openIndex !== null;
  const count = images.length;
  const current = openIndex === null ? null : images[openIndex];

  const close = useCallback(() => setOpenIndex(null), []);

  const prev = useCallback(() => {
    // 到头不循环：已经是第一张就停在第一张
    setOpenIndex((i) => (i === null || i <= 0 ? i : i - 1));
  }, []);

  const next = useCallback(() => {
    setOpenIndex((i) => (i === null || i >= count - 1 ? i : i + 1));
  }, [count]);

  // 打开时锁住页面滚动，关闭 / 卸载时恢复。
  // 锁滚动会让竖向滚动条消失、页面横向抖一下，所以同时补上等宽的 padding。
  useEffect(() => {
    if (!isOpen) return;
    const { body } = document;
    const prevOverflow = body.style.overflow;
    const prevPaddingRight = body.style.paddingRight;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    return () => {
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPaddingRight;
    };
  }, [isOpen]);

  // 键盘：Esc 关闭，← → 切换
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, close, prev, next]);

  // 焦点管理：打开时进关闭按钮，关闭后回到刚才点的缩略图
  useEffect(() => {
    if (isOpen) {
      closeBtnRef.current?.focus();
    } else {
      triggerRef.current?.focus();
    }
  }, [isOpen]);

  if (count === 0) return null;

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {images.map((url, i) => (
          <button
            key={`${url}-${i}`}
            type="button"
            onClick={(e) => {
              triggerRef.current = e.currentTarget;
              setOpenIndex(i);
            }}
            aria-label={`查看 ${title} 的第 ${i + 1} 张图片`}
            className="relative aspect-[4/3] w-full cursor-zoom-in"
          >
            <Image
              src={url}
              alt={`${title} 图片 ${i + 1}`}
              fill
              sizes="(max-width: 640px) 50vw, 33vw"
              className="rounded-md border border-line dark:border-gray-700 object-cover hover:opacity-90 transition-opacity"
            />
          </button>
        ))}
      </div>

      {isOpen && current && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${title} 图片预览`}
          // 只有直接点在遮罩上才关：图片、按钮各自 stopPropagation
          onClick={close}
          className="fixed inset-0 z-50 bg-black/85"
        >
          {/* 关闭按钮 */}
          <button
            ref={closeBtnRef}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              close();
            }}
            aria-label="关闭预览"
            className="absolute top-4 right-4 z-10 w-9 h-9 flex items-center justify-center
              rounded-full bg-white/10 text-white text-[15px] leading-none
              hover:bg-white/25 transition-colors outline-none
              focus-visible:ring-2 focus-visible:ring-white/70"
          >
            ✕
          </button>

          {count > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  prev();
                }}
                disabled={openIndex === 0}
                aria-label="上一张"
                className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-10
                  w-10 h-10 flex items-center justify-center rounded-full
                  bg-white/10 text-white hover:bg-white/25 transition-colors
                  disabled:opacity-30 disabled:hover:bg-white/10 disabled:cursor-not-allowed
                  outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                  <path d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  next();
                }}
                disabled={openIndex === count - 1}
                aria-label="下一张"
                className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-10
                  w-10 h-10 flex items-center justify-center rounded-full
                  bg-white/10 text-white hover:bg-white/25 transition-colors
                  disabled:opacity-30 disabled:hover:bg-white/10 disabled:cursor-not-allowed
                  outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                  <path d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </>
          )}

          {/* 大图：object-contain 不裁切；点图片本身不关闭 */}
          <div className="absolute inset-0 flex items-center justify-center p-4 sm:p-12 pointer-events-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current}
              alt={`${title} 图片 ${(openIndex ?? 0) + 1}`}
              onClick={(e) => e.stopPropagation()}
              className="max-h-full max-w-full object-contain pointer-events-auto select-none"
            />
          </div>

          {count > 1 && (
            <p
              aria-live="polite"
              className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10
                px-3 py-1 rounded-full bg-white/10 text-white font-mono text-[12px] tnum"
            >
              {(openIndex ?? 0) + 1} / {count}
            </p>
          )}
        </div>
      )}
    </>
  );
}
