import * as assert from "node:assert/strict";
import { rulebookLinks } from "@/lib/rulebook";

const sample = {
  id: "01234567-89ab-cdef-0123-456789abcdef",
  title: "花砖物语",
  nameEn: "Azul",
  rulebook: { url: null, hasAttachment: false, edition: "" },
};

export const tests = [
  {
    name: "规则书的原文与私有附件入口独立，附件只指向 Notion 页面",
    run() {
      const url = "https://example.org/rules/book.html";
      const links = rulebookLinks({ ...sample, rulebook: { url, hasAttachment: true, edition: "中文" } });
      assert.equal(links.source, url);
      assert.equal(links.archive, "https://app.notion.com/p/0123456789abcdef0123456789abcdef");
      assert.equal(rulebookLinks({ ...sample, rulebook: { ...sample.rulebook, url } }).archive, null);
    },
  },
  {
    name: "规则书为空或链接不安全时，按中英文名称搜索",
    run() {
      for (const url of [null, "javascript:alert(1)", "https://", "https://foo@example.com/"]) {
        const links = rulebookLinks({ ...sample, rulebook: { ...sample.rulebook, url } });
        assert.equal(links.source, null);
        assert.equal(links.archive, null);
        assert.equal(new URL(links.search).searchParams.get("q"), "花砖物语 Azul 桌游 简体中文 规则书");
      }
    },
  },
];
