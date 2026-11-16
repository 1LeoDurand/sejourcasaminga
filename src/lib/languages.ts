// Spoken languages offered in the profile picker (French labels, canonical form).
// profiles.languages stays a plain string[]; values are stored as the labels below,
// and older free-text values are kept as they are (only their display is normalised).

export const LANGUAGE_OPTIONS: string[] = [
  "Français",
  "Anglais",
  "Espagnol",
  "Allemand",
  "Italien",
  "Portugais",
  "Néerlandais",
  "Catalan",
  "Basque",
  "Breton",
  "Occitan",
  "Corse",
  "Alsacien",
  "Arabe",
  "Berbère / tamazight",
  "Wolof",
  "Polonais",
  "Roumain",
  "Grec",
  "Turc",
  "Russe",
  "Ukrainien",
  "Chinois",
  "Japonais",
  "Coréen",
  "Hindi",
  "Langue des signes française (LSF)",
  "Suédois",
  "Danois",
  "Norvégien",
  "Finnois",
  "Tchèque",
  "Hongrois",
  "Croate",
  "Serbe",
  "Hébreu",
  "Persan",
  "Swahili",
  "Vietnamien",
  "Bulgare",
  "Slovaque",
  "Slovène",
  "Albanais",
  "Lituanien",
  "Letton",
  "Estonien",
  "Irlandais",
  "Galicien",
  "Luxembourgeois",
  "Bengali",
  "Indonésien",
  "Thaï",
];

/** Lower-case, accent-free, punctuation-free key used to compare language names. */
export const normalizeLanguage = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Display form: trimmed, first letter upper-cased, canonical label if the value is in the list. */
export const displayLanguage = (value: string): string => {
  const v = (value || "").trim();
  if (!v) return "";
  const key = normalizeLanguage(v);
  const known = LANGUAGE_OPTIONS.find((o) => normalizeLanguage(o) === key);
  if (known) return known;
  return v.charAt(0).toLocaleUpperCase("fr") + v.slice(1);
};

export const isKnownLanguage = (value: string): boolean => {
  const key = normalizeLanguage(value);
  return LANGUAGE_OPTIONS.some((o) => normalizeLanguage(o) === key);
};

export const hasLanguage = (list: string[], value: string): boolean => {
  const key = normalizeLanguage(value);
  return list.some((l) => normalizeLanguage(l) === key);
};
