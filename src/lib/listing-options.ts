// Starting proposals for the "house rules" and "highlights" checklists.
// Values are stored as plain strings in listings.practical_rules / listings.highlights,
// so a ticked proposal simply adds its label to the array.

export const HOUSE_RULE_OPTIONS: string[] = [
  "Non-fumeur",
  "Fumeur à l'extérieur seulement",
  "Animaux bienvenus",
  "Pas d'animaux",
  "Enfants bienvenus",
  "Silence après 22 h",
  "Participation aux repas partagés",
  "Participation aux tâches collectives",
  "Tri et compost",
  "Toilettes sèches",
  "Pas de fête",
  "Chaussures retirées à l'intérieur",
  "Arrivée avant 20 h",
  "Eau et énergie à économiser",
];

export const HIGHLIGHT_OPTIONS: string[] = [
  "Jardin ou potager",
  "Repas partagés",
  "Accès à la nature",
  "Calme",
  "Proche des transports",
  "Vélos disponibles",
  "Ateliers ou chantiers",
  "Salle commune",
  "Cuisine équipée",
  "Wifi",
  "Lieu adapté aux familles",
  "Accessible PMR",
  "Vie collective riche",
  "Randonnées au départ du lieu",
];

/** Trim entries, drop empty ones and duplicates. Used on save and on display. */
export function cleanStringList(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    if (typeof raw !== "string") continue;
    const v = raw.trim();
    if (!v || seen.has(v.toLowerCase())) continue;
    seen.add(v.toLowerCase());
    out.push(v);
  }
  return out;
}
