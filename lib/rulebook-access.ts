
// Add a record only after checking public display rights for this file.
// The signed query expires. A replacement upload has a different path.
const approved = new Set((process.env.RULEBOOK_PUBLIC_FILES ?? "").split("\n"));

export function mayReadOriginal(id: string, source: string, file: string, grants = approved) {
  try {
    const url = new URL(file);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    const key = JSON.stringify([id, source, url.origin + url.pathname]);
    return grants.has(key);
  } catch {
    return false;
  }
}
