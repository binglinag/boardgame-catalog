import * as assert from "node:assert/strict";
import {
  APIErrorCode,
  APIResponseError,
  RequestTimeoutError,
} from "@notionhq/client";
import {
  isNotFoundError,
  isTransientError,
  isValidationError,
  withNotionRetry,
} from "@/lib/notion-retry";

interface TestCase {
  name: string;
  run: () => void | Promise<void>;
}

/** 造一个 Notion SDK 的真实错误实例（isNotionClientError 靠 instanceof 判定） */
function apiError(
  code: string,
  status: number,
  headers: unknown = {},
): APIResponseError {
  return new APIResponseError({
    code: code as APIErrorCode,
    status,
    message: `${code} (${status})`,
    headers,
    rawBodyText: "",
  });
}

/** edge 运行时下 headers 是 Headers 实例，不是普通对象 */
function headersWith(retryAfter: string) {
  return { get: (name: string) => (name === "retry-after" ? retryAfter : null) };
}

export const tests: TestCase[] = [
  {
    name: "isNotFoundError 只认 Notion 明确的 object_not_found",
    run() {
      assert.equal(isNotFoundError(apiError("object_not_found", 404)), true);
      assert.equal(isNotFoundError(apiError("rate_limited", 429)), false);
      assert.equal(isNotFoundError(apiError("internal_server_error", 500)), false);
      assert.equal(isNotFoundError(new RequestTimeoutError()), false);
      assert.equal(isNotFoundError(new TypeError("fetch failed")), false);
      assert.equal(isNotFoundError(null), false);
    },
  },
  {
    name: "isValidationError 识别列不存在（用于「游戏ID」降级）",
    run() {
      assert.equal(isValidationError(apiError("validation_error", 400)), true);
      assert.equal(isValidationError(apiError("object_not_found", 404)), false);
      assert.equal(isValidationError(new TypeError("fetch failed")), false);
    },
  },
  {
    name: "isTransientError 区分「值得重试」和「重试也没用」",
    run() {
      // 值得重试
      assert.equal(isTransientError(apiError("rate_limited", 429)), true);
      assert.equal(isTransientError(apiError("internal_server_error", 500)), true);
      assert.equal(isTransientError(apiError("service_unavailable", 503)), true);
      assert.equal(isTransientError(new RequestTimeoutError()), true);
      assert.equal(isTransientError(new TypeError("fetch failed")), true);

      // 重试也没用
      assert.equal(isTransientError(apiError("object_not_found", 404)), false);
      assert.equal(isTransientError(apiError("unauthorized", 401)), false);
      assert.equal(isTransientError(apiError("restricted_resource", 403)), false);
      assert.equal(isTransientError(apiError("validation_error", 400)), false);
    },
  },
  {
    name: "withNotionRetry 对限流重试并最终成功",
    async run() {
      let calls = 0;
      const result = await withNotionRetry(async () => {
        calls++;
        if (calls === 1) throw apiError("rate_limited", 429, headersWith("0"));
        return "ok";
      });

      assert.equal(result, "ok");
      assert.equal(calls, 2);
    },
  },
  {
    name: "withNotionRetry 不对真 404 重试（省配额）",
    async run() {
      let calls = 0;
      await assert.rejects(
        withNotionRetry(async () => {
          calls++;
          throw apiError("object_not_found", 404);
        }),
      );
      assert.equal(calls, 1);
    },
  },
  {
    name: "withNotionRetry 用尽次数后抛出",
    async run() {
      let calls = 0;
      await assert.rejects(
        withNotionRetry(
          async () => {
            calls++;
            throw apiError("rate_limited", 429, headersWith("0"));
          },
          3,
        ),
      );
      assert.equal(calls, 3);
    },
  },
  {
    name: "withNotionRetry 遇到很长的 Retry-After 直接放弃，不卡住请求",
    async run() {
      let calls = 0;
      await assert.rejects(
        withNotionRetry(async () => {
          calls++;
          throw apiError("rate_limited", 429, headersWith("30"));
        }),
      );
      assert.equal(calls, 1);
    },
  },
  {
    name: "withNotionRetry 能读普通对象形式的 headers（node 运行时）",
    async run() {
      let calls = 0;
      const result = await withNotionRetry(async () => {
        calls++;
        if (calls === 1) {
          throw apiError("rate_limited", 429, { "retry-after": "0" });
        }
        return "ok";
      });

      assert.equal(result, "ok");
      assert.equal(calls, 2);
    },
  },
];
