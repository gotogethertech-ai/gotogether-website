import { ImageResponse } from "next/og";
import indiaMap from "@svg-maps/india";
import { createPublicServerClient } from "@/lib/supabase/public-server";
import { fetchJourney, summarizeJourney, STATE_TO_MAP_ID, projectLatLng } from "@/lib/journey";

type SvgMap = { viewBox: string; locations: { id: string; name: string; path: string }[] };
const india = indiaMap as unknown as SvgMap;

const SIZE = { width: 1080, height: 1350 }; // Instagram portrait

/**
 * Shareable "my travel journey" card (PNG) — real stats + India map with
 * visited states and places. Public data only (same as the profile page).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return new Response("Not found", { status: 404 });

  const supabase = createPublicServerClient();
  const [{ data: person }, journey] = await Promise.all([
    supabase.from("public_user_profiles").select("name").eq("id", userId).maybeSingle(),
    fetchJourney(supabase, userId),
  ]);
  if (!person?.name) return new Response("Not found", { status: 404 });

  const s = summarizeJourney(journey.places);
  const visitedIds = new Set(
    journey.places.map((p) => (p.state ? STATE_TO_MAP_ID[p.state.toLowerCase()] : undefined)).filter(Boolean) as string[]
  );
  const dots = journey.places
    .filter((p) => p.latitude !== null && p.longitude !== null)
    .map((p) => projectLatLng(p.latitude!, p.longitude!));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${india.viewBox}">${india.locations
    .map((l) => `<path d="${l.path}" fill="${visitedIds.has(l.id) ? "#3b82f6" : "rgba(255,255,255,0.14)"}" stroke="rgba(255,255,255,0.5)" stroke-width="0.8"/>`)
    .join("")}${dots.map((d) => `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="6" fill="#fb923c" stroke="#fff" stroke-width="2"/>`).join("")}</svg>`;
  const mapSrc = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

  const first = person.name.split(" ")[0];
  const stats = [
    { v: s.trips, l: "trips" },
    { v: s.places, l: "places" },
    { v: s.states, l: "states" },
    { v: s.byKind.mountain ?? 0, l: "mountains" },
    { v: s.byKind.beach ?? 0, l: "beaches" },
  ];

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(160deg, #0b1b3f 0%, #12305e 55%, #7c2d12 100%)", color: "white", padding: 72, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", width: 56, height: 56, borderRadius: 28, background: "#f97316", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 800 }}>G</div>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 800 }}>GoTogether</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 48 }}>
          <div style={{ display: "flex", fontSize: 34, color: "#fdba74", fontWeight: 700 }}>{`${first}'s travel journey`}</div>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 800, lineHeight: 1.02, marginTop: 8 }}>
            {`${s.states} state${s.states === 1 ? "" : "s"}, ${s.places} place${s.places === 1 ? "" : "s"}`}
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", marginTop: 24 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mapSrc} alt="" width={560} height={637} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 24 }}>
          {stats.map((x) => (
            <div key={x.l} style={{ display: "flex", flexDirection: "column", alignItems: "center", background: "rgba(255,255,255,0.1)", borderRadius: 24, padding: "20px 26px", minWidth: 160 }}>
              <div style={{ display: "flex", fontSize: 56, fontWeight: 800 }}>{x.v}</div>
              <div style={{ display: "flex", fontSize: 26, color: "rgba(255,255,255,0.75)" }}>{x.l}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", marginTop: 36, fontSize: 28, color: "rgba(255,255,255,0.8)" }}>
          {"Don't just travel. Find your people. · gotogether.in"}
        </div>
      </div>
    ),
    { ...SIZE, headers: { "Cache-Control": "public, max-age=600, s-maxage=600" } }
  );
}
