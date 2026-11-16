import { useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { LANGUAGE_OPTIONS, displayLanguage, hasLanguage, normalizeLanguage } from "@/lib/languages";

interface Props {
  value: string[];
  onChange: (next: string[]) => void;
}

/** Multi-select list of spoken languages with search, plus a free field for "Autre langue". */
const LanguagePicker = ({ value, onChange }: Props) => {
  const [open, setOpen] = useState(false);
  const [showOther, setShowOther] = useState(false);
  const [other, setOther] = useState("");

  const toggle = (label: string) => {
    const key = normalizeLanguage(label);
    onChange(hasLanguage(value, label) ? value.filter((l) => normalizeLanguage(l) !== key) : [...value, label]);
  };

  const addOther = () => {
    const v = other.trim();
    if (!v) return;
    if (!hasLanguage(value, v)) onChange([...value, displayLanguage(v)]);
    setOther("");
  };

  const remove = (index: number) => onChange(value.filter((_, i) => i !== index));

  return (
    <div className="space-y-3">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((lang, i) => (
            <span key={`${lang}-${i}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs">
              {displayLanguage(lang)}
              <button
                type="button"
                onClick={() => remove(i)}
                className="hover:text-destructive"
                aria-label={`Retirer ${displayLanguage(lang)}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between font-normal">
            Choisir une langue
            <ChevronsUpDown className="h-4 w-4 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
          <Command>
            <CommandInput placeholder="Rechercher une langue…" />
            <CommandList>
              <CommandEmpty>Aucune langue trouvée. Utilisez « Autre langue ».</CommandEmpty>
              <CommandGroup>
                {LANGUAGE_OPTIONS.map((label) => (
                  <CommandItem key={label} value={label} onSelect={() => toggle(label)}>
                    <Check className={`mr-2 h-4 w-4 ${hasLanguage(value, label) ? "opacity-100" : "opacity-0"}`} />
                    {label}
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup>
                <CommandItem
                  value="autre langue"
                  onSelect={() => {
                    setShowOther(true);
                    setOpen(false);
                  }}
                >
                  Autre langue…
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {showOther && (
        <div className="flex gap-2">
          <Input
            value={other}
            onChange={(e) => setOther(e.target.value)}
            placeholder="Nom de la langue"
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addOther())}
          />
          <Button type="button" variant="outline" size="sm" onClick={addOther}>
            Ajouter
          </Button>
        </div>
      )}
    </div>
  );
};

export default LanguagePicker;
