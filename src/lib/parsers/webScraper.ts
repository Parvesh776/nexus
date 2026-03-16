/**
 * Fetch a URL and extract readable text from its HTML.
 * Uses DOMParser — runs fully in the renderer.
 * Note: Some URLs may block due to CORS. Use a CORS proxy for those.
 */
export async function scrapeUrl(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; Nexus/1.0)" },
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);

  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("text/plain")) {
    return res.text();
  }

  const html = await res.text();
  const doc = new DOMParser().parseFromString(html, "text/html");

  // Remove non-content elements
  for (const tag of ["script", "style", "nav", "footer", "header", "aside"]) {
    doc.querySelectorAll(tag).forEach((el) => el.remove());
  }

  // Prefer <main> or <article>, fall back to <body>
  const root =
    doc.querySelector("main") ??
    doc.querySelector("article") ??
    doc.body;

  return (root?.innerText ?? root?.textContent ?? "")
    .replace(/\s{3,}/g, "\n\n")
    .trim();
}
