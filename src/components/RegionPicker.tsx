import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  CONTINENT_NAMES,
  countriesOf,
  regionsOf,
  regionPref,
  continentOfPref,
  prefLabel,
  isBroaderThan,
} from "@/lib/geo-regions";

interface Props {
  value: string[];
  onChange: (next: string[]) => void;
}

const OTHER_GROUP = "Autres";

/** Cascade continent > country > region. Adds the most specific level chosen. */
const RegionPicker = ({ value, onChange }: Props) => {
  const [continent, setContinent] = useState("");
  const [country, setCountry] = useState("");
  const [region, setRegion] = useState("");

  const countries = useMemo(() => (continent ? countriesOf(continent) : []), [continent]);
  const regions = country ? regionsOf(country) : [];

  const target = region ? regionPref(country, region) : country || continent;
  const targetLabel = region || country || continent;

  const add = () => {
    if (!target) return;
    if (value.includes(target) || value.some((v) => isBroaderThan(v, target))) {
      // Already covered by an equal or broader choice
    } else {
      // A broader choice replaces the narrower ones it covers
      onChange([...value.filter((v) => !isBroaderThan(target, v)), target]);
    }
    setRegion("");
  };

  const remove = (v: string) => onChange(value.filter((x) => x !== v));

  // Group chips by continent; unplaceable legacy values go under "Autres"
  const groups = useMemo(() => {
    const map = new Map<string, string[]>();
    value.forEach((v) => {
      const g = continentOfPref(v) || OTHER_GROUP;
      map.set(g, [...(map.get(g) || []), v]);
    });
    return [...CONTINENT_NAMES, OTHER_GROUP].filter((g) => map.has(g)).map((g) => ({ name: g, items: map.get(g)! }));
  }, [value]);

  return (
    <div className="space-y-3">
      {groups.length > 0 && (
        <div className="space-y-2">
          {groups.map((g) => (
            <div key={g.name}>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">{g.name}</p>
              <div className="flex flex-wrap gap-2">
                {g.items.map((v) => (
                  <span key={v} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs">
                    {prefLabel(v)}
                    <button type="button" onClick={() => remove(v)} className="hover:text-destructive" aria-label={`Retirer ${prefLabel(v)}`}>
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <Select
          value={continent}
          onValueChange={(v) => {
            setContinent(v);
            setCountry("");
            setRegion("");
          }}
        >
          <SelectTrigger><SelectValue placeholder="Continent" /></SelectTrigger>
          <SelectContent>
            {CONTINENT_NAMES.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {continent && (
          <Select
            value={country || "__all"}
            onValueChange={(v) => {
              setCountry(v === "__all" ? "" : v);
              setRegion("");
            }}
          >
            <SelectTrigger><SelectValue placeholder="Pays" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all">Tout le continent</SelectItem>
              {countries.map((c) => (
                <SelectItem key={c.code} value={c.name}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {country && regions.length > 0 && (
          <Select value={region || "__all"} onValueChange={(v) => setRegion(v === "__all" ? "" : v)}>
            <SelectTrigger><SelectValue placeholder="Région" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all">Tout le pays</SelectItem>
              {regions.map((r) => (
                <SelectItem key={r} value={r}>{r}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Button type="button" variant="outline" size="sm" onClick={add} disabled={!target}>
          <Plus className="h-4 w-4 mr-1" />
          {target ? `Ajouter : ${targetLabel}` : "Ajouter"}
        </Button>
      </div>
    </div>
  );
};

export default RegionPicker;
