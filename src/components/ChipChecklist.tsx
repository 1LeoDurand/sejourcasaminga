import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface ChipChecklistProps {
  options: string[];
  value: string[];
  onChange: (next: string[]) => void;
  addLabel: string; // e.g. "Ajouter une règle"
  max?: number;
}

/**
 * Clickable proposals plus a free-text field. Stored values stay a string array:
 * a ticked proposal adds its label, unknown existing values show up as free additions.
 */
const ChipChecklist = ({ options, value, onChange, addLabel, max }: ChipChecklistProps) => {
  const [draft, setDraft] = useState("");
  const norm = (s: string) => s.trim().toLowerCase();
  const filled = value.filter((v) => v.trim());
  const isOn = (opt: string) => value.some((v) => norm(v) === norm(opt));
  const extras = filled.filter((v) => !options.some((o) => norm(o) === norm(v)));
  const full = max !== undefined && filled.length >= max;

  const toggle = (opt: string) => {
    if (isOn(opt)) onChange(value.filter((v) => norm(v) !== norm(opt)));
    else if (!full) onChange([...value, opt]);
  };
  const add = () => {
    const v = draft.trim();
    if (!v || full || value.some((x) => norm(x) === norm(v))) { setDraft(""); return; }
    onChange([...value, v]);
    setDraft("");
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const on = isOn(opt);
          return (
            <button
              type="button"
              key={opt}
              aria-pressed={on}
              disabled={!on && full}
              onClick={() => toggle(opt)}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors disabled:opacity-40 ${
                on ? "border-primary bg-primary/10 text-foreground font-medium" : "border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              {on ? "✓ " : ""}{opt}
            </button>
          );
        })}
        {extras.map((x) => (
          <span key={x} className="inline-flex items-center gap-1 rounded-full border border-primary bg-primary/10 px-3 py-1.5 text-sm font-medium text-foreground">
            {x}
            <button type="button" aria-label={`Retirer ${x}`} onClick={() => onChange(value.filter((v) => v !== x))}>
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}
      </div>
      {max !== undefined && (
        <p className="text-xs text-muted-foreground">{filled.length} sur {max} au maximum</p>
      )}
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder={addLabel}
          disabled={full}
        />
        <Button type="button" variant="outline" size="sm" onClick={add} disabled={full || !draft.trim()}>
          <Plus className="h-4 w-4 mr-1" /> Ajouter
        </Button>
      </div>
    </div>
  );
};

export default ChipChecklist;
