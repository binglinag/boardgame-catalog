import * as assert from "node:assert/strict";
import { mayReadOriginal } from "@/lib/rulebook-access";

export const tests = [{
  name: "原版默认不公开，授权只匹配指定条目、来源和文件，允许签名续期",
  run() {
    const id = "game";
    const source = "https://publisher.example/book";
    const file = "https://notion.example/uuid/book.pdf";
    const grants = new Set([JSON.stringify([id, source, file])]);
    assert.equal(mayReadOriginal(id, source, file), false);
    assert.equal(mayReadOriginal(id, source, file + "?signature=new", grants), true);
    assert.equal(mayReadOriginal(id, source, file + ".new", grants), false);
    assert.equal(mayReadOriginal(id, source + "2", file, grants), false);
    assert.equal(mayReadOriginal("another", source, file, grants), false);
    assert.equal(mayReadOriginal(id, source, "invalid", grants), false);
  },
}];
