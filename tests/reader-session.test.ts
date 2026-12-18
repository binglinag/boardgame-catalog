import * as assert from "node:assert/strict";
import { signReader, validReader } from "@/lib/reader-session";

export const tests = [{
  name: "私人阅读会话拒绝未登录、篡改、过期和更换密码的请求",
  run() {
    const value = signReader(Date.now() + 60000, "test");
    assert.ok(validReader(value, "test"));
    assert.equal(validReader(undefined, "test"), false);
    assert.equal(validReader(value, ""), false);
    assert.equal(validReader(value, "changed"), false);
    assert.equal(validReader(value + "1", "test"), false);
    assert.equal(validReader(signReader(Date.now() - 1, "test"), "test"), false);
  },
}];
