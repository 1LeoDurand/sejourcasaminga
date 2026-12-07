import { useTranslation } from "react-i18next";
import { usePlaceStatus } from "@/hooks/use-place-status";
import { cn } from "@/lib/utils";

interface Props {
  place: { id: string; is_demo?: boolean | null } | null | undefined;
  /** "badge" = short pill for cards, "notice" = pill + one explanatory sentence for detail pages. */
  variant?: "badge" | "notice";
  className?: string;
}

/**
 * Tells the visitor when a place is an example or has not been claimed by
 * the place itself. Renders nothing for a real, joined place.
 */
const PlaceStatusBadge = ({ place, variant = "badge", className }: Props) => {
  const { t } = useTranslation();
  const status = usePlaceStatus(place);
  if (status === "real") return null;

  const pill = (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm",
        status === "demo" ? "bg-[#2E211A] text-[#F4CC63]" : "bg-background/95 text-foreground ring-1 ring-border",
        variant === "badge" && className,
      )}
    >
      {t(`placeStatus.${status}`)}
    </span>
  );

  if (variant === "badge") return pill;

  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border bg-warm/60 px-3.5 py-2.5", className)}>
      {pill}
      <p className="text-sm text-muted-foreground">{t(`placeStatus.${status}Hint`)}</p>
    </div>
  );
};

export default PlaceStatusBadge;
