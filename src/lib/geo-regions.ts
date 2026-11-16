// Continent > country > region data for the "preferred regions" picker, and the
// matching rules used to compare those preferences with places.
//
// Storage format (user_preferences.preferred_regions stays a string[]):
//   "Europe"             a whole continent
//   "France"             a whole country (French name)
//   "France > Bretagne"  a region of a country (separator " > ")
// Legacy values are a bare region name ("Bretagne"); they still match (see matchesRegionPref).

export const REGION_SEP = " > ";

export const CONTINENTS: Record<string, string[]> = {
  "Europe": "AL AD AT BY BE BA BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB VA".split(" "),
  "Afrique": "DZ AO BJ BW BF BI CM CV CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW".split(" "),
  "Asie et Moyen-Orient": "AF AM AZ BH BD BT BN KH CN GE IN ID IR IQ IL JP JO KZ KW KG LA LB MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TR TM AE UZ VN YE".split(" "),
  "Amérique du Nord": "CA US MX".split(" "),
  "Amérique centrale et Caraïbes": "BZ CR SV GT HN NI PA CU DO HT JM BS BB TT AG DM GD KN LC VC".split(" "),
  "Amérique du Sud": "AR BO BR CL CO EC GY PY PE SR UY VE".split(" "),
  "Océanie": "AU NZ FJ PG WS TO VU SB KI FM MH NR PW TV".split(" "),
};

export const CONTINENT_NAMES = Object.keys(CONTINENTS);

const norm = (s: string): string =>
  (s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

let displayNames: Intl.DisplayNames | null = null;
try {
  displayNames = new Intl.DisplayNames(["fr"], { type: "region" });
} catch {
  displayNames = null;
}

/** French country name from an ISO code (falls back to the code). */
export const countryName = (code: string): string => displayNames?.of(code) || code;

const CODE_TO_CONTINENT: Record<string, string> = {};
const NAME_TO_CODE: Record<string, string> = {};
Object.entries(CONTINENTS).forEach(([continent, codes]) =>
  codes.forEach((code) => {
    CODE_TO_CONTINENT[code] = continent;
    NAME_TO_CODE[norm(countryName(code))] = code;
    NAME_TO_CODE[norm(code)] = code;
  })
);
// Common spellings found in place data
Object.entries({
  "royaume uni": "GB",
  "angleterre": "GB",
  "ecosse": "GB",
  "pays de galles": "GB",
  "etats unis": "US",
  "usa": "US",
  "republique tcheque": "CZ",
  "tchequie": "CZ",
  "pays bas": "NL",
  "hollande": "NL",
}).forEach(([k, v]) => (NAME_TO_CODE[k] = v));

/** Countries of a continent, sorted by French name. */
export const countriesOf = (continent: string): { code: string; name: string }[] =>
  (CONTINENTS[continent] || [])
    .map((code) => ({ code, name: countryName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

/** Regions by country, keyed by the French country name. Other countries stop at the country level. */
export const REGIONS_BY_COUNTRY: Record<string, string[]> = {
  "France": [
    "Auvergne-Rhône-Alpes", "Bourgogne-Franche-Comté", "Bretagne", "Centre-Val de Loire", "Corse",
    "Grand Est", "Hauts-de-France", "Île-de-France", "Normandie", "Nouvelle-Aquitaine", "Occitanie",
    "Pays de la Loire", "Provence-Alpes-Côte d'Azur",
    "Guadeloupe", "Martinique", "Guyane", "La Réunion", "Mayotte",
  ],
  "Belgique": ["Bruxelles-Capitale", "Flandre", "Wallonie"],
  "Suisse": [
    "Appenzell Rhodes-Extérieures", "Appenzell Rhodes-Intérieures", "Argovie", "Bâle-Campagne", "Bâle-Ville",
    "Berne", "Fribourg", "Genève", "Glaris", "Grisons", "Jura", "Lucerne", "Neuchâtel", "Nidwald", "Obwald",
    "Saint-Gall", "Schaffhouse", "Schwytz", "Soleure", "Tessin", "Thurgovie", "Uri", "Valais", "Vaud", "Zoug", "Zurich",
  ],
  "Espagne": [
    "Andalousie", "Aragon", "Asturies", "Baléares", "Canaries", "Cantabrie", "Castille-et-León", "Castille-La Manche",
    "Catalogne", "Communauté valencienne", "Estrémadure", "Galice", "La Rioja", "Madrid", "Murcie", "Navarre", "Pays basque",
  ],
  "Italie": [
    "Abruzzes", "Basilicate", "Calabre", "Campanie", "Émilie-Romagne", "Frioul-Vénétie Julienne", "Latium", "Ligurie",
    "Lombardie", "Marches", "Molise", "Ombrie", "Piémont", "Pouilles", "Sardaigne", "Sicile", "Toscane",
    "Trentin-Haut-Adige", "Val d'Aoste", "Vénétie",
  ],
  "Allemagne": [
    "Bade-Wurtemberg", "Bavière", "Berlin", "Brandebourg", "Brême", "Hambourg", "Hesse", "Mecklembourg-Poméranie-Occidentale",
    "Basse-Saxe", "Rhénanie-du-Nord-Westphalie", "Rhénanie-Palatinat", "Sarre", "Saxe", "Saxe-Anhalt",
    "Schleswig-Holstein", "Thuringe",
  ],
  "Portugal": ["Nord", "Centre", "Lisbonne", "Alentejo", "Algarve", "Açores", "Madère"],
};

export const regionsOf = (country: string): string[] => REGIONS_BY_COUNTRY[country] || [];

export const regionPref = (country: string, region: string) => `${country}${REGION_SEP}${region}`;

export type ParsedPref =
  | { kind: "continent"; continent: string }
  | { kind: "country"; country: string }
  | { kind: "region"; country: string | null; region: string };

/** Interprets a stored value. A bare string is a continent, a country, or a legacy region name. */
export const parsePref = (value: string): ParsedPref => {
  if (value.includes(REGION_SEP)) {
    const [country, ...rest] = value.split(REGION_SEP);
    return { kind: "region", country: country.trim(), region: rest.join(REGION_SEP).trim() };
  }
  const v = norm(value);
  const continent = CONTINENT_NAMES.find((c) => norm(c) === v);
  if (continent) return { kind: "continent", continent };
  if (NAME_TO_CODE[v]) return { kind: "country", country: countryName(NAME_TO_CODE[v]) };
  // Legacy bare region name: attach it to the country that owns it when known
  const owner = Object.entries(REGIONS_BY_COUNTRY).find(([, regions]) => regions.some((r) => norm(r) === v));
  return { kind: "region", country: owner ? owner[0] : null, region: value.trim() };
};

const countryCode = (name: string | null | undefined): string | null => (name ? NAME_TO_CODE[norm(name)] || null : null);

/** Continent a stored value belongs to, or null (legacy value we cannot place). */
export const continentOfPref = (value: string): string | null => {
  const p = parsePref(value);
  if (p.kind === "continent") return p.continent;
  const code = countryCode(p.country);
  return code ? CODE_TO_CONTINENT[code] || null : null;
};

/** Human label of a stored value ("France > Bretagne" -> "Bretagne", "France" -> "France"). */
export const prefLabel = (value: string): string => {
  const p = parsePref(value);
  if (p.kind === "continent") return p.continent;
  if (p.kind === "country") return p.country;
  return p.region;
};

/** True when `a` covers `b` (a continent covers its countries and regions, a country its regions). */
export const isBroaderThan = (a: string, b: string): boolean => {
  const pa = parsePref(a);
  const pb = parsePref(b);
  if (pa.kind === "continent") return pb.kind !== "continent" && continentOfPref(b) === pa.continent;
  if (pa.kind === "country") {
    return pb.kind === "region" && !!pb.country && countryCode(pb.country) === countryCode(pa.country);
  }
  return false;
};

export interface PlaceGeo {
  region?: string | null;
  country?: string | null;
}

/** True when a place falls under one stored preference. Handles legacy bare region names. */
export const matchesRegionPref = (pref: string, place: PlaceGeo): boolean => {
  const p = parsePref(pref);
  // A place without country but with a known French region is treated as French.
  const frenchRegion =
    !place.country && !!place.region && regionsOf("France").some((r) => norm(r) === norm(place.region as string));
  const code = countryCode(place.country) || (frenchRegion ? "FR" : null);

  if (p.kind === "continent") return !!code && CODE_TO_CONTINENT[code] === p.continent;
  if (p.kind === "country") return !!code && code === countryCode(p.country);

  if (!place.region || norm(place.region) !== norm(p.region)) return false;
  // Region qualified by a country: the place country must agree when it is known.
  const prefCode = countryCode(p.country);
  if (prefCode && code && code !== prefCode) return false;
  return true;
};

export const matchesAnyRegionPref = (prefs: string[] | null | undefined, place: PlaceGeo): boolean =>
  !!prefs && prefs.some((pref) => matchesRegionPref(pref, place));
