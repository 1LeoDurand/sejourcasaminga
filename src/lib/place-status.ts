/**
 * Honest labelling of what a visitor is looking at.
 *
 * - "demo"      : an example place seeded to show how the network works.
 * - "unclaimed" : a real place whose page exists but nobody from the place
 *                 has joined it (no member row).
 * - "real"      : a place with at least one member.
 */
export type PlaceStatus = "demo" | "unclaimed" | "real";

// Demo places are seeded with ids in this range. The `is_demo` column
// (migration 20261116130000) takes over as soon as it exists in the database.
const DEMO_ID_PREFIX = "d1000000-";

type PlaceLike = { id: string; is_demo?: boolean | null } | null | undefined;

export function isDemoPlace(place: PlaceLike): boolean {
  if (!place) return false;
  return place.is_demo === true || String(place.id).startsWith(DEMO_ID_PREFIX);
}

/**
 * `placeIdsWithMembers` is undefined while loading: we then report "real" so
 * that no "unclaimed" label flashes on a place that does have members.
 */
export function placeStatus(place: PlaceLike, placeIdsWithMembers?: Set<string>): PlaceStatus {
  if (!place) return "real";
  if (isDemoPlace(place)) return "demo";
  if (placeIdsWithMembers && !placeIdsWithMembers.has(place.id)) return "unclaimed";
  return "real";
}

/** Places that count as part of the network: not a demo, and joined by someone. */
export function countRealPlaces(places: PlaceLike[] | undefined, placeIdsWithMembers?: Set<string>): number {
  if (!places || !placeIdsWithMembers) return 0;
  return places.filter((p) => placeStatus(p, placeIdsWithMembers) === "real").length;
}
