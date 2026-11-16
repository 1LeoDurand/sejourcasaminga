import { Label } from "@/components/ui/label";
import { RELATIONSHIP_QUESTION, RELATIONSHIP_OPTIONS } from "@/lib/listing-options";

interface RelationshipFieldProps {
  value: string;
  onChange: (v: any) => void;
}

/** Plain-language radio list for listings.collective_relationship. */
const RelationshipField = ({ value, onChange }: RelationshipFieldProps) => (
  <div>
    <Label>{RELATIONSHIP_QUESTION}</Label>
    <div className="mt-2 space-y-2" role="radiogroup" aria-label={RELATIONSHIP_QUESTION}>
      {RELATIONSHIP_OPTIONS.map((opt) => {
        const on = value === opt.value;
        return (
          <label
            key={opt.value}
            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
              on ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
            }`}
          >
            <input
              type="radio"
              name="collective_relationship"
              className="mt-1 accent-[hsl(var(--primary))]"
              checked={on}
              onChange={() => onChange(opt.value)}
            />
            <span>
              <span className="block text-sm font-medium text-foreground">{opt.label}</span>
              <span className="block text-xs text-muted-foreground">{opt.help}</span>
            </span>
          </label>
        );
      })}
    </div>
  </div>
);

export default RelationshipField;
