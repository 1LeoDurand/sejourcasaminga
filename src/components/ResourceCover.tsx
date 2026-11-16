import { useState } from "react";
import { BookOpen, Film, Clapperboard, Mic, FileText, Compass, LucideIcon } from "lucide-react";

const TYPE_ICON: Record<string, LucideIcon> = {
  livre: BookOpen,
  film: Film,
  documentaire: Clapperboard,
  podcast: Mic,
  article: FileText,
  guide: Compass,
};

// Types whose cover is a portrait poster that must not be cropped.
const POSTER_TYPES = new Set(["film", "documentaire", "livre"]);

/**
 * Resource cover image with a typed fallback (gradient + icon) when no image is set.
 * Keeps resource cards visually consistent even without a cover.
 */
export default function ResourceCover({
  image,
  title,
  type,
  className = "",
  poster = false,
}: {
  image?: string | null;
  title: string;
  type: string;
  className?: string;
  /** Card mode: for film / documentary / book, show the whole poster over a blurred copy of itself. */
  poster?: boolean;
}) {
  // Fall back to the typed placeholder when a (third-party) cover fails to load.
  const [failed, setFailed] = useState(false);
  if (image && !failed && poster && POSTER_TYPES.has(type)) {
    return (
      <div className={`relative flex items-center justify-center overflow-hidden bg-muted ${className}`}>
        <img
          src={image}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 h-[calc(100%+2rem)] w-[calc(100%+2rem)] max-w-none scale-110 object-cover blur-[18px]"
          loading="lazy"
          onError={() => setFailed(true)}
        />
        <img
          src={image}
          alt={title}
          className="relative h-[85%] w-auto max-w-[90%] rounded object-contain shadow-lg"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      </div>
    );
  }
  if (image && !failed) {
    return <img src={image} alt={title} className={className} loading="lazy" onError={() => setFailed(true)} />;
  }
  const Icon = TYPE_ICON[type] || FileText;
  return (
    <div
      className={`flex items-center justify-center bg-gradient-to-br from-primary/15 to-primary/5 ${className}`}
      aria-hidden="true"
    >
      <Icon className="h-10 w-10 text-primary/40" />
    </div>
  );
}
