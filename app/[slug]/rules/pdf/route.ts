import { getOriginalFile } from "@/lib/notion";
import { isNotFoundError } from "@/lib/notion-retry";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const missing = () => new Response(null, { status: 404 });
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(slug)) return missing();
  try {
    const url = await getOriginalFile(slug);
    if (!url) return missing();
    // Stream the uploaded PDF without exposing a temporary Notion URL or accepting a client URL.
    const pdf = await fetch(url, { cache: "no-store", signal: request.signal });
    if (!pdf.ok || !pdf.body || !pdf.headers.get("content-type")?.startsWith("application/pdf")) {
      return new Response(null, { status: 502 });
    }
    return new Response(pdf.body, { headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="rules.pdf"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    } });
  } catch (error) {
    return isNotFoundError(error) ? missing() : new Response(null, { status: 503 });
  }
}
