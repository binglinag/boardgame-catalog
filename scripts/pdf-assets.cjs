// 让主线程、worker 和字体资源始终使用同一版本，移动端无需第三方 CDN。
const fs = require("node:fs");
const path = require("node:path");
const base = path.dirname(require.resolve("pdfjs-dist/package.json"));
const target = path.join(__dirname, "../public/pdfjs");
fs.mkdirSync(target, { recursive: true });
for (const name of ["cmaps", "standard_fonts", "wasm", "LICENSE", "legacy/build/pdf.min.mjs", "legacy/build/pdf.worker.min.mjs"]) {
  fs.cpSync(path.join(base, name), path.join(target, path.basename(name)), { recursive: true });
}
