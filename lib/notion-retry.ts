import { isNotionClientError } from "@notionhq/client";

/**
 * Notion 调用的错误分类与重试。
 *
 * 背景：详情页偶发 404。根因是 getGameBySlug 把所有异常都 catch 成 null，
 * 上层再把 null 转成 notFound() —— 于是「被限流 / Notion 5xx / 网络抖动」
 * 全被渲染成「这个页面不存在」，用户看到的是一句谎话。
 *
 * Notion 内部集成的限流是令牌桶：平均 3 req/s，可突发 3 个。
 * 详情页一次访问原本要打 5 次 Notion，刚好压在线上，所以是「偶发」而不是「必现」。
 */

/** Notion 明确表示「对象不存在」—— 这才是真 404 */
export function isNotFoundError(err: unknown): boolean {
  if (!isNotionClientError(err)) return false;
  const e = err as { code?: string; status?: number };
  return e.code === "object_not_found" || e.status === 404;
}

/** 「游戏ID」之类的列不存在时，Notion 回的是 validation_error */
export function isValidationError(err: unknown): boolean {
  if (!isNotionClientError(err)) return false;
  const e = err as { code?: string; status?: number };
  return e.code === "validation_error" || e.status === 400;
}

/**
 * 值得重试的瞬时错误：限流、服务端故障、请求超时、网络层异常。
 * 4xx 里只有 429 值得重试——其余（401/403/400）是配置问题，重试只是白等。
 */
export function isTransientError(err: unknown): boolean {
  if (isNotFoundError(err)) return false;

  if (isNotionClientError(err)) {
    const e = err as { code?: string; status?: number };
    if (typeof e.status === "number") return e.status === 429 || e.status >= 500;
    // 没有 HTTP 状态码的 Notion 错误只有请求超时（默认 60s）
    return e.code === "notionhq_client_request_timeout";
  }

  // 不是 SDK 抛的：TypeError: fetch failed / 连接重置等，重试有意义
  return err instanceof Error;
}

/**
 * 读 429 响应里的 Retry-After（秒）。
 * headers 在 node-fetch 下是普通对象，在 edge 下是 Headers，两种都要能取。
 */
function retryAfterSeconds(err: unknown): number | null {
  if (!isNotionClientError(err)) return null;
  const headers = (err as { headers?: unknown }).headers;
  if (!headers) return null;

  let raw: string | null = null;
  const h = headers as { get?: (name: string) => string | null };
  if (typeof h.get === "function") {
    raw = h.get("retry-after");
  } else {
    const rec = headers as Record<string, string | string[] | undefined>;
    const v = rec["retry-after"] ?? rec["Retry-After"];
    raw = Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
  }

  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** 单次重试最多等这么久。Notion 让等 30 秒时，卡住一个 edge 函数更糟，不如快速失败让用户点重试 */
const MAX_RETRY_WAIT_MS = 1500;
/** 超过这个等待就直接放弃重试，交给上层的错误页 */
const FAIL_FAST_AFTER_S = 5;

/**
 * 对瞬时错误做退避重试。
 * 非瞬时错误（真 404、401、validation_error）立刻抛出，不浪费配额。
 */
export async function withNotionRetry<T>(
  fn: () => Promise<T>,
  attempts = 3,
): Promise<T> {
  let lastError: unknown;

  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const isLast = i === attempts - 1;
      if (isLast || !isTransientError(err)) throw err;

      const retryAfter = retryAfterSeconds(err);
      if (retryAfter !== null && retryAfter > FAIL_FAST_AFTER_S) throw err;

      const backoff = 400 * 2 ** i;
      const wait = retryAfter !== null
        ? Math.min(retryAfter * 1000, MAX_RETRY_WAIT_MS)
        : Math.min(backoff, MAX_RETRY_WAIT_MS);

      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }

  throw lastError;
}
