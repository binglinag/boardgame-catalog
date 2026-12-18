"use client";

import Link from "next/link";
import { logout } from "./session";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist";
import styles from "./reader.module.css";

type Props = { id: string; title: string; source: string; language: string; text: boolean; signedIn: boolean; backup: string | null };
type Sheet = { pdf: PDFPageProxy; ratio: number };

function SheetCanvas({ sheet }: { sheet: Sheet }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = ref.current!;
    let active = false;
    let task: RenderTask | undefined;
    function clear() {
      task?.cancel();
      task = undefined;
      el.replaceChildren();
    }
    function draw() {
      if (!active || !el.clientWidth) return;
      clear();
      setFailed(false);
      const canvas = document.createElement("canvas");
      const unit = sheet.pdf.getViewport({ scale: 1 });
      // Limit bitmap size on high-DPI mobile devices.
      const scale = Math.min(el.clientWidth * devicePixelRatio / unit.width,
        4096 / Math.max(unit.width, unit.height), Math.sqrt(6000000 / (unit.width * unit.height)));
      const viewport = sheet.pdf.getViewport({ scale });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      canvas.style.visibility = "hidden";
      el.append(canvas);
      task = sheet.pdf.render({ canvas, viewport });
      const current = task;
      task.promise.then(() => { canvas.style.visibility = "visible"; }).catch(() => { if (task === current) setFailed(true); });
    }
    const visible = new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
      if (active) draw(); else clear();
    }, { root: el.closest("[role=region]"), rootMargin: "65% 0px" });
    const resize = new ResizeObserver(draw);
    visible.observe(el);
    resize.observe(el);
    return () => { visible.disconnect(); resize.disconnect(); clear(); };
  }, [sheet]);
  return (
    <article aria-label={`第 ${sheet.pdf.pageNumber} 页`} style={{ aspectRatio: sheet.ratio, "--ratio": sheet.ratio } as React.CSSProperties}>
      <div ref={ref} />
      {failed && <span>本页加载失败，请打开下方的 PDF</span>}
    </article>
  );
}

export default function Reader({ id, title, source, language, backup, text, signedIn }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [canFull, enableFull] = useState(false);
  const [full, setFull] = useState(false);
  const path = `/${id}/rules/pdf` + (text ? "?version=text" : "");
  const key = `reader:${id}:${source}`;

  useEffect(() => {
    let disposed = false;
    let loading: ReturnType<typeof import("pdfjs-dist").getDocument> | undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    async function load() {
      const moduleUrl = "/pdfjs/pdf.min.mjs";
      const pdfjs: typeof import("pdfjs-dist") = await import(/* webpackIgnore: true */ moduleUrl);
      if (disposed) return;
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
      loading = pdfjs.getDocument({ url: path, isEvalSupported: false, cMapUrl: "/pdfjs/cmaps/",
        cMapPacked: true, standardFontDataUrl: "/pdfjs/standard_fonts/", wasmUrl: "/pdfjs/wasm/" });
      const doc: PDFDocumentProxy = await loading.promise;
      const pages = await Promise.all(Array.from({ length: doc.numPages }, async (_, i) => {
        const pdf = await doc.getPage(i + 1);
        const { width, height } = pdf.getViewport({ scale: 1 });
        return { pdf, ratio: width / height };
      }));
      if (!disposed) setSheets(pages);
    }
    load().catch(() => { if (!disposed) setError(true); });
    enableFull(document.fullscreenEnabled);
    const changed = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", changed);
    return () => {
      disposed = true;
      void loading?.destroy();
      document.body.style.overflow = previous;
      document.removeEventListener("fullscreenchange", changed);
    };
  }, [path]);

  function go(n: number) {
    const item = scroller.current?.querySelectorAll("article")[n - 1];
    if (item) scroller.current!.scrollTop = item.offsetTop;
  }

  useEffect(() => {
    if (!sheets.length) return;
    const container = scroller.current!;
    const pages = Array.from(container.querySelectorAll("article"));
    let saved = 1;
    try { saved = Number(localStorage.getItem(key)) || 1; } catch {}
    go(Math.min(sheets.length, Math.max(1, saved)));
    let last = 0;
    function track() {
      const line = container.scrollTop + Math.min(container.clientHeight * 0.25, 72);
      const index = pages.findIndex(el => el.offsetTop + el.offsetHeight > line);
      const current = container.scrollHeight - container.scrollTop <= container.clientHeight + 2
        ? sheets.length : index < 0 ? sheets.length : index + 1;
      if (current === last) return;
      last = current;
      setPage(current);
      try { localStorage.setItem(key, String(current)); } catch {}
    }
    function keys(e: KeyboardEvent) {
      if (e.target instanceof HTMLSelectElement) return;
      if (e.key === "ArrowRight") go(last + 1);
      if (e.key === "ArrowLeft") go(last - 1);
    }
    track();
    container.addEventListener("scroll", track, { passive: true });
    window.addEventListener("keydown", keys);
    return () => {
      container.removeEventListener("scroll", track);
      window.removeEventListener("keydown", keys);
    };
  }, [sheets, key]);

  function scale(next: number) {
    const el = scroller.current!;
    const anchor = el.querySelectorAll("article")[page - 1];
    if (!anchor) return;
    const fraction = (el.scrollTop + el.clientHeight / 2 - anchor.offsetTop) / anchor.offsetHeight;
    setZoom(next);
    requestAnimationFrame(() => {
      el.scrollTop = anchor.offsetTop + fraction * anchor.offsetHeight - el.clientHeight / 2;
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    });
  }

  return (
    <div ref={root} className={styles.reader}>
      <div className={styles.top}>
        <Link href={`/${id}`}>‹ 返回</Link>
        <div><strong>{title}</strong><small>{language} · {text ? "文字版" : "原版规则书"}</small></div>
        {backup && <a href={backup} target={backup.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer">{text ? "原版" : "文字版"}</a>}
        {signedIn && <form action={logout}><button>退出</button></form>}
        {canFull &&
          <button onClick={() => void (full ? document.exitFullscreen() : root.current!.requestFullscreen()).catch(() => {})}>{full ? "退出全屏" : "全屏"}</button>}
      </div>
      <div role="region" aria-label="连续阅读" ref={scroller} className={styles.scroll}>
        {!sheets.length ? <div role="status" className={styles.status}>{error ?
          <>加载失败，请刷新页面检查登录状态。<a href={source} target="_blank" rel="noreferrer">访问来源</a></> : "正在加载规则书…"}</div> :
          <div style={{ width: `min(${zoom}%, ${zoom * 9}px)`, margin: "auto" }}>
            {sheets.map(s => <SheetCanvas key={s.pdf.pageNumber} sheet={s} />)}
          </div>}
      </div>
      <div className={styles.controls}>
        <button disabled={page <= 1} aria-label="上一页" onClick={() => go(page - 1)}>‹</button>
        <select aria-label="跳转页码" value={page} disabled={!sheets.length} onChange={e => go(Number(e.target.value))}>
          {sheets.map((_, i) => <option value={i + 1} key={i}>{i + 1} / {sheets.length}</option>)}
        </select>
        <button disabled={page >= sheets.length} aria-label="下一页" onClick={() => go(page + 1)}>›</button>
        <button disabled={zoom <= 75} aria-label="缩小" onClick={() => scale(zoom - 25)}>−</button>
        <button aria-label="恢复默认缩放" onClick={() => scale(100)}>{zoom}%</button>
        <button disabled={zoom >= 300} aria-label="放大" onClick={() => scale(zoom + 25)}>＋</button>
        <a href={path} target="_blank" rel="noreferrer">PDF</a>
        <a href={source} target="_blank" rel="noreferrer">来源</a>
      </div>
    </div>
  );
}
