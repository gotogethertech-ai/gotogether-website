import { ogCard, photoDataUrl, OG_SIZE } from "@/lib/og";
import { PHOTOS } from "@/lib/stock-photos";

export const alt = "GoTogether — Don't just travel. Find your people.";
export const size = OG_SIZE;
export const contentType = "image/png";
export const revalidate = 86400;

export default async function Image() {
  const photo = await photoDataUrl(PHOTOS.friendsCliffVan.src.replace("w=1600", "w=1200"));
  return ogCard({
    photo,
    eyebrow: "India's travel-together community",
    title: "Don't just travel. Find your people.",
    lines: ["Join trips, find travel partners, share your journeys."],
  });
}
