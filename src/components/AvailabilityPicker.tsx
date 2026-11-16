import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import {
  useListingAvailabilities, useCreateAvailability, useDeleteAvailability,
} from "@/hooks/use-availabilities";
import {
  format, addMonths, startOfMonth, endOfMonth, eachDayOfInterval,
  isWithinInterval, isBefore, startOfDay,
} from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "@/hooks/use-toast";

// Same statuses and colours as the standalone calendar page.
export const AVAILABILITY_STATUS_OPTIONS = [
  { value: "available", label: "Disponible", color: "bg-olive/20 text-olive border-olive/30", dot: "bg-olive" },
  { value: "reciprocal_only", label: "Échange réciproque", color: "bg-soleil/20 text-soleil-foreground border-soleil/30", dot: "bg-soleil" },
  { value: "unavailable", label: "Indisponible", color: "bg-muted text-muted-foreground border-border", dot: "bg-muted-foreground" },
];

const WEEK_DAYS = ["LU", "MA", "ME", "JE", "VE", "SA", "DI"];

/**
 * Tap-to-select availability calendar for one existing listing.
 * Tap a first day then a last day to pick a range (one day = tap it twice),
 * choose a status, then add the period. Periods are saved immediately.
 */
const AvailabilityPicker = ({ listingId }: { listingId: string }) => {
  const { data: avails = [], isLoading } = useListingAvailabilities(listingId);
  const createAvailability = useCreateAvailability();
  const deleteAvailability = useDeleteAvailability();

  const today = startOfDay(new Date());
  const [firstMonth, setFirstMonth] = useState(startOfMonth(new Date()));
  const [range, setRange] = useState<{ start: Date | null; end: Date | null }>({ start: null, end: null });
  // True after the first tap: the next tap closes the range.
  const [pendingEnd, setPendingEnd] = useState(false);
  const [status, setStatus] = useState("available");

  const months = [firstMonth, addMonths(firstMonth, 1)];

  const availabilityForDay = (day: Date) =>
    (avails as any[]).find((a) =>
      isWithinInterval(day, { start: new Date(a.start_date), end: new Date(a.end_date) }),
    );

  const onDay = (day: Date) => {
    if (isBefore(day, today)) return;
    if (!pendingEnd || !range.start) {
      setRange({ start: day, end: day });
      setPendingEnd(true);
    } else {
      const s = range.start < day ? range.start : day;
      const e = range.start < day ? day : range.start;
      setRange({ start: s, end: e });
      setPendingEnd(false);
    }
  };

  const reset = () => { setRange({ start: null, end: null }); setPendingEnd(false); };

  const handleAdd = async () => {
    if (!range.start || !range.end) return;
    try {
      await createAvailability.mutateAsync({
        listing_id: listingId,
        start_date: format(range.start, "yyyy-MM-dd"),
        end_date: format(range.end, "yyyy-MM-dd"),
        status,
      });
      reset();
      toast({ title: "Disponibilité ajoutée ✓" });
    } catch (err: any) {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Touchez le premier jour, puis le dernier jour de la période (un seul jour : touchez-le deux fois).
      </p>

      {isLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}

      {(avails as any[]).length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Vos périodes</p>
          {(avails as any[]).map((av) => {
            const opt = AVAILABILITY_STATUS_OPTIONS.find((o) => o.value === av.status);
            return (
              <div key={av.id} className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm ${opt?.color || ""}`}>
                <div className={`h-2.5 w-2.5 rounded-full shrink-0 ${opt?.dot || "bg-muted-foreground"}`} />
                <span className="flex-1">
                  du {format(new Date(av.start_date), "dd MMM", { locale: fr })} au {format(new Date(av.end_date), "dd MMM yyyy", { locale: fr })}
                </span>
                <span className="text-xs opacity-70 hidden sm:inline">{opt?.label}</span>
                <button
                  type="button"
                  aria-label="Supprimer cette période"
                  onClick={() => deleteAvailability.mutate(av.id)}
                  className="text-destructive hover:bg-destructive/10 rounded p-1 ml-1"
                >×</button>
              </div>
            );
          })}
        </div>
      )}

      {range.start && range.end && (
        <div className="rounded-xl border bg-card shadow-sm p-3 space-y-3">
          <p className="text-sm font-medium text-foreground">
            {range.start.getTime() === range.end.getTime()
              ? `Le ${format(range.start, "d MMMM yyyy", { locale: fr })}`
              : `Du ${format(range.start, "d MMM", { locale: fr })} au ${format(range.end, "d MMM yyyy", { locale: fr })}`}
          </p>
          <div className="flex flex-wrap gap-2">
            {AVAILABILITY_STATUS_OPTIONS.map((opt) => (
              <button
                type="button"
                key={opt.value}
                onClick={() => setStatus(opt.value)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-colors ${
                  status === opt.value ? "border-primary bg-primary/5 font-medium" : "border-border hover:bg-muted"
                }`}
              >
                <div className={`h-2.5 w-2.5 rounded-full ${opt.dot}`} />
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Button type="button" size="sm" className="flex-1" onClick={handleAdd} disabled={createAvailability.isPending}>
              {createAvailability.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />}
              Ajouter cette période
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={reset}>Annuler</Button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" size="icon" aria-label="Mois précédent"
          disabled={!isBefore(today, firstMonth)} onClick={() => setFirstMonth(addMonths(firstMonth, -1))}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" aria-label="Mois suivant"
          onClick={() => setFirstMonth(addMonths(firstMonth, 1))}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {months.map((month) => {
          const days = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });
          const offset = (startOfMonth(month).getDay() + 6) % 7;
          return (
            <div key={month.toISOString()} className="rounded-xl border bg-card p-3">
              <h3 className="text-sm font-semibold capitalize text-center mb-2">
                {format(month, "MMMM yyyy", { locale: fr })}
              </h3>
              <div className="grid grid-cols-7 gap-1">
                {WEEK_DAYS.map((d) => (
                  <div key={d} className="text-center text-[10px] font-medium text-muted-foreground py-1">{d}</div>
                ))}
                {Array.from({ length: offset }).map((_, i) => <div key={`e${i}`} />)}
                {days.map((day) => {
                  const av = availabilityForDay(day);
                  const isPast = isBefore(day, today);
                  const isEdge = (range.start && day.getTime() === range.start.getTime()) ||
                    (range.end && day.getTime() === range.end.getTime());
                  const inRange = range.start && range.end &&
                    isWithinInterval(day, { start: range.start, end: range.end });
                  let bg = "";
                  if (av?.status === "available") bg = "bg-olive/20 text-olive";
                  else if (av?.status === "reciprocal_only") bg = "bg-soleil/20 text-soleil-foreground";
                  else if (av?.status === "unavailable") bg = "bg-muted text-muted-foreground";
                  return (
                    <button
                      type="button"
                      key={day.toISOString()}
                      disabled={isPast}
                      onClick={() => onDay(day)}
                      className={`h-9 w-full rounded-md text-xs font-medium transition-all ${
                        isPast ? "text-muted-foreground/30 cursor-not-allowed" : "hover:ring-2 hover:ring-primary/30 cursor-pointer"
                      } ${bg} ${inRange && !isEdge ? "bg-primary/10" : ""} ${isEdge ? "ring-2 ring-primary bg-primary/20 text-primary" : ""}`}
                    >
                      {format(day, "d")}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-4">
        {AVAILABILITY_STATUS_OPTIONS.map((opt) => (
          <div key={opt.value} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <div className={`h-3 w-3 rounded-full ${opt.dot}`} />
            {opt.label}
          </div>
        ))}
      </div>
    </div>
  );
};

export default AvailabilityPicker;
