/**
 * Returns `next` only if it's a same-site relative path ("/explore",
 * "/trips/abc?x=1"); otherwise "/". Blocks open redirects such as
 * "//evil.com", "/\evil.com", "@evil.com" or "https://evil.com", which
 * would otherwise be appended to the origin (`${origin}${next}`) and send
 * a freshly signed-in user off-site.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next) return "/";
  if (!next.startsWith("/")) return "/";
  if (next.startsWith("//") || next.startsWith("/\\")) return "/";
  // Reject control characters / whitespace that browsers strip or
  // normalise in surprising ways.
  if (/[\u0000-\u001f\s]/.test(next)) return "/";
  return next;
}
