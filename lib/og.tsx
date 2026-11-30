import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

/**
 * Fetch a photo for an OG card and inline it as a data URL. Satori (the
 * OG renderer) only handles JPEG/PNG, so anything else (e.g. WebP uploads)
 * or any failure returns null and the card falls back to a gradient.
 */
export async function photoDataUrl(src: string | null | undefined): Promise<string | null> {
  if (!src || !src.startsWith("https://")) return null;
  try {
    const res = await fetch(src, { headers: { Accept: "image/jpeg,image/png" }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (!/image\/(jpeg|png)/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > 4_000_000) return null;
    return `data:${type.split(";")[0]};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export function ogCard(opts: {
  photo: string | null;
  eyebrow: string;
  title: string;
  lines: string[];
  badge?: string | null;
}) {
  const { photo, eyebrow, title, lines, badge } = opts;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "linear-gradient(135deg, #1e3a8a 0%, #0f766e 55%, #ea580c 100%)",
          fontFamily: "sans-serif",
        }}
      >
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" width={1200} height={630} style={{ position: "absolute", inset: 0, objectFit: "cover", width: "100%", height: "100%" }} />
        )}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            background: "linear-gradient(90deg, rgba(10,15,30,0.88) 0%, rgba(10,15,30,0.55) 55%, rgba(10,15,30,0.15) 100%)",
          }}
        />
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 64px", width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ display: "flex", width: 46, height: 46, borderRadius: 23, background: "#f97316", alignItems: "center", justifyContent: "center", color: "white", fontSize: 22, fontWeight: 800 }}>
              G
            </div>
            <div style={{ display: "flex", color: "white", fontSize: 30, fontWeight: 800, letterSpacing: -0.5 }}>GoTogether</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 820 }}>
            <div style={{ display: "flex", color: "#fdba74", fontSize: 26, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2 }}>{eyebrow}</div>
            <div style={{ display: "flex", color: "white", fontSize: title.length > 48 ? 54 : 66, fontWeight: 800, lineHeight: 1.05, marginTop: 10 }}>{title}</div>
            {lines.map((l) => (
              <div key={l} style={{ color: "rgba(255,255,255,0.88)", fontSize: 30, marginTop: 14 }}>
                {l}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {badge && (
              <div style={{ display: "flex", background: "#f97316", color: "white", fontSize: 26, fontWeight: 800, padding: "10px 22px", borderRadius: 999 }}>{badge}</div>
            )}
            <div style={{ display: "flex", color: "rgba(255,255,255,0.8)", fontSize: 24 }}>{"gotogether.in · Don't just travel. Find your people."}</div>
          </div>
        </div>
      </div>
    ),
    OG_SIZE
  );
}
