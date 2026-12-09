import { pinyin } from "pinyin-pro";

/**
 * 搜索索引：在服务端一次性算好，客户端只做子串匹配。
 *
 * 原来 client-home 在每次按键时，对全部桌游各跑两遍 pinyin()，
 * 并且把 pinyin-pro（约 550KB）整个打进了首页的客户端包。
 * 挪到服务端后，按键时只剩一次 includes()，客户端也不再需要这个库。
 */

/** 字段分隔符：用户几乎不可能输入，用来防止跨字段误命中 */
const SEP = "\u0001";

export function buildSearchKey(title: string, nameEn: string): string {
  const zh = (title ?? "").toLowerCase();
  const en = (nameEn ?? "").toLowerCase();

  if (!zh) return `${zh}${SEP}${en}`;

  const full = pinyin(title, { toneType: "none", type: "array" }).join("");
  const initials = pinyin(title, {
    pattern: "first",
    toneType: "none",
    type: "array",
  }).join("");

  return `${zh}${SEP}${en}${SEP}${full}${SEP}${initials}`;
}
