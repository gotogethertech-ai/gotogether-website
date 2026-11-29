/**
 * Curated free-licence travel photography (Pexels licence: free for
 * commercial use, no attribution required — https://www.pexels.com/license/).
 *
 * Used for marketing surfaces (homepage hero, section backdrops) and as a
 * last-resort cover for a trip/destination when neither the organiser nor
 * an admin has uploaded a real photo yet. Real uploaded photos always win.
 *
 * Every <SmartImage> that renders one of these falls back to the local
 * illustrated placeholder if the remote image ever fails to load, so a
 * removed stock photo can never leave a broken image on the page.
 */

const pexels = (id: number, w = 1600) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

export type StockPhoto = { src: string; alt: string; place?: string };

export const PHOTOS = {
  friendsCliffVan: { src: pexels(2385291), alt: "Group of friends celebrating on a mountain cliff beside their van", place: "Himalayan road trip" },
  pangong: { src: pexels(14477905), alt: "Turquoise Pangong lake ringed by mountains under a blue sky", place: "Pangong Tso, Ladakh" },
  campValley: { src: pexels(4401697), alt: "Group of travellers camping in a mountain valley", place: "Camping in the valley" },
  trekkersSnow: { src: pexels(9963738), alt: "Trekkers climbing a snowy Himalayan slope", place: "Snow trek, Uttarakhand" },
  goaAerial: { src: pexels(32262472), alt: "Aerial view of a palm-lined tropical beach in Goa", place: "Palolem, Goa" },
  manaliSnow: { src: pexels(11538476), alt: "Snow-covered mountains under a blue sky near Manali", place: "Manali, Himachal" },
  spitiKey: { src: pexels(31346683), alt: "Key Monastery on a snowy ridge in Spiti Valley", place: "Key Monastery, Spiti" },
  spitiVillage: { src: pexels(5238635), alt: "Village in Spiti Valley below rugged mountains", place: "Spiti Valley" },
  trailMountain: { src: pexels(2385271), alt: "Friends walking a narrow trail on a mountainside", place: "Mountain trail" },
  goaPalms: { src: pexels(1424615), alt: "Palm trees at sunset on the Goa coast", place: "Goa" },
  goaSunsetFamily: { src: pexels(29124852), alt: "People silhouetted against a sunset on a Goa beach", place: "Goa" },
  campfireForest: { src: pexels(2509093), alt: "Tent and campfire glowing in a forest at night", place: "Forest camp" },
  campfireThree: { src: pexels(10938245), alt: "Three friends silhouetted around a campfire", place: "Campfire night" },
  bonfireCouple: { src: pexels(776117), alt: "Two travellers sitting beside a bonfire at night", place: "Bonfire" },
  friendsSelfieTent: { src: pexels(7149137), alt: "Group of friends taking a selfie by their tent at night", place: "Camp night" },
  jaipurHawaMahal: { src: pexels(15395061), alt: "Pink sandstone facade of Hawa Mahal in Jaipur", place: "Hawa Mahal, Jaipur" },
  jaipurPalaceWinds: { src: pexels(29002477), alt: "Hawa Mahal, the Palace of Winds, in Jaipur", place: "Jaipur" },
  kashmirShikara: { src: pexels(12750077), alt: "Travellers on a shikara on Dal Lake with mountains behind", place: "Dal Lake, Kashmir" },
  kashmirCalm: { src: pexels(28944986), alt: "Shikara boat on calm water in Srinagar", place: "Srinagar" },
  summitSolo: { src: pexels(939722), alt: "Traveller on a mountain top looking at snow-capped peaks", place: "Himalayan summit" },
  himalayaBackpacker: { src: pexels(7846473), alt: "Backpacker standing on a snow-covered Himalayan peak", place: "Himalaya" },
} satisfies Record<string, StockPhoto>;

/** Hero slideshow, in order. First frame is the LCP image. */
export const HERO_SLIDES: StockPhoto[] = [
  PHOTOS.friendsCliffVan,
  PHOTOS.pangong,
  PHOTOS.campValley,
  PHOTOS.spitiKey,
  PHOTOS.goaAerial,
];

/** Destination keyword → photo. Matched case-insensitively against the
 * destination's name/slug. */
const DESTINATION_PHOTOS: [RegExp, StockPhoto][] = [
  [/ladakh|leh|pangong|nubra/i, PHOTOS.pangong],
  [/spiti|kaza|chandratal/i, PHOTOS.spitiKey],
  [/manali|solang|kullu|sissu|atal/i, PHOTOS.manaliSnow],
  [/kasol|tosh|parvati|kheerganga/i, PHOTOS.trailMountain],
  [/goa|palolem|anjuna|gokarna/i, PHOTOS.goaAerial],
  [/jaipur|rajasthan|udaipur|jodhpur|jaisalmer/i, PHOTOS.jaipurHawaMahal],
  [/kashmir|srinagar|gulmarg|pahalgam|sonmarg/i, PHOTOS.kashmirShikara],
  [/kedar|tungnath|chopta|auli|valley of flowers|uttarakhand|hampta|triund|bir|mcleod|dharamshala/i, PHOTOS.trekkersSnow],
  [/rishikesh|mussoorie|nainital|dhanaulti|lansdowne/i, PHOTOS.campValley],
];

const PLACEHOLDER_BY_SLUG = new Set([
  "kasol", "goa", "bir", "rishikesh", "mussoorie", "spiti", "leh-ladakh", "kashmir",
  "jaipur", "kullu", "manali", "mcleodganj", "udaipur",
]);

/** A stock photo for a destination name, or null if nothing fits. */
export function stockPhotoForDestination(name: string | null | undefined): StockPhoto | null {
  if (!name) return null;
  for (const [re, photo] of DESTINATION_PHOTOS) if (re.test(name)) return photo;
  return null;
}

/** Local illustrated placeholder for a destination (always available). */
export function placeholderForDestination(name: string | null | undefined): string {
  const slug = (name ?? "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-");
  if (PLACEHOLDER_BY_SLUG.has(slug)) return `/placeholders/${slug}.svg`;
  if (/ladakh|leh/.test(slug)) return "/placeholders/leh-ladakh.svg";
  return "/placeholders/manali.svg";
}

/**
 * Best available cover image: the trip's own upload → the destination's
 * admin-set cover → a matching stock photo → the illustrated placeholder.
 */
export function bestCoverImage(opts: {
  tripCover?: string | null;
  destinationCover?: string | null;
  destinationName?: string | null;
}): string {
  return (
    opts.tripCover ||
    opts.destinationCover ||
    stockPhotoForDestination(opts.destinationName)?.src ||
    placeholderForDestination(opts.destinationName)
  );
}
