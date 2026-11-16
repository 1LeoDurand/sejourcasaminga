import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Circle } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, Loader2 } from "lucide-react";

type GeoPoint = { lat: number; lon: number };
type GeoLevel = "city" | "region" | "country";
type GeoResult = { point: GeoPoint; level: GeoLevel };
// A failed lookup (result null) is cached only for NULL_TTL_MS so a transient
// miss or a later Nominatim improvement is not remembered forever.
type GeoEntry = { result: GeoResult | null; ts: number };
type GeoCache = Record<string, GeoEntry>;

const CACHE_KEY = "casaminga.geocache.v2";
const NULL_TTL_MS = 24 * 60 * 60 * 1000;
// Nominatim usage policy: at most one request per second
const NOMINATIM_DELAY_MS = 1100;

const LEVEL_VIEW: Record<GeoLevel, { zoom: number; radius: number | null }> = {
  city: { zoom: 13, radius: 1200 },
  region: { zoom: 9, radius: 15000 },
  country: { zoom: 6, radius: null },
};

const readCache = (): GeoCache => {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  } catch {
    return {};
  }
};

const writeCache = (c: GeoCache) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    /* ignore */
  }
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function geocode(query: string): Promise<GeoPoint | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`,
      { headers: { Accept: "application/json" } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data) && data[0]) {
      return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) };
    }
    return null;
  } catch {
    return null;
  }
}

/** Tries city+region+country, then region+country, then country alone (sequentially). */
async function geocodeWithFallback(
  city?: string | null,
  region?: string | null,
  country?: string | null,
): Promise<GeoResult | null> {
  const attempts: { query: string; level: GeoLevel }[] = [];
  const add = (parts: (string | null | undefined)[], level: GeoLevel) => {
    const query = parts.filter(Boolean).join(", ");
    if (query && !attempts.some((a) => a.query === query)) attempts.push({ query, level });
  };
  if (city) add([city, region, country], "city");
  if (region) add([region, country], "region");
  if (country) add([country], "country");

  for (let i = 0; i < attempts.length; i++) {
    if (i > 0) await sleep(NOMINATIM_DELAY_MS);
    const point = await geocode(attempts[i].query);
    if (point) return { point, level: attempts[i].level };
  }
  return null;
}

/**
 * Privacy-friendly location map for the public listing page.
 * Shows an approximate area (circle) centered on the city/region,
 * never the exact address.
 */
export default function ListingLocationMap({
  city,
  region,
  country,
  label,
}: {
  city?: string | null;
  region?: string | null;
  country?: string | null;
  label?: string | null;
}) {
  const query = [city, region, country].filter(Boolean).join(", ");
  const [geo, setGeo] = useState<GeoResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!query) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const cache = readCache();
    const hit = cache[query];
    if (hit && (hit.result || Date.now() - hit.ts < NULL_TTL_MS)) {
      setGeo(hit.result);
      setLoading(false);
      return;
    }
    setLoading(true);
    geocodeWithFallback(city, region, country).then((r) => {
      if (cancelled) return;
      writeCache({ ...readCache(), [query]: { result: r, ts: Date.now() } });
      setGeo(r);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [query, city, region, country]);

  const point = geo?.point ?? null;
  const view = LEVEL_VIEW[geo?.level ?? "city"];
  const precision =
    geo?.level === "region" ? " au niveau de la région" : geo?.level === "country" ? " au niveau du pays" : "";

  const displayLabel = label || [city, region].filter(Boolean).join(", ") || country || "";

  if (!query) return null;

  return (
    <div className="mt-8">
      <h2 className="text-lg text-foreground mb-3 flex items-center gap-2">
        <MapPin className="h-5 w-5 text-primary" />
        Localisation
      </h2>

      <div className="relative h-72 w-full overflow-hidden rounded-2xl border">
        {loading ? (
          <div className="flex h-full items-center justify-center bg-muted/40">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : point ? (
          <MapContainer
            key={`${point.lat},${point.lon},${view.zoom}`}
            center={[point.lat, point.lon]}
            zoom={view.zoom}
            scrollWheelZoom={false}
            className="h-full w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {view.radius && (
              <Circle
                center={[point.lat, point.lon]}
                radius={view.radius}
                pathOptions={{
                  color: "hsl(42 85% 55%)",
                  fillColor: "hsl(42 85% 62%)",
                  fillOpacity: 0.25,
                  weight: 1.5,
                }}
              />
            )}
          </MapContainer>
        ) : (
          <div className="flex h-full items-center justify-center bg-muted/40 text-sm text-muted-foreground">
            Localisation indisponible
          </div>
        )}
      </div>

      {displayLabel && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5" />
          {displayLabel} : localisation approximative{precision} pour préserver la confidentialité de l'hôte.
        </p>
      )}
    </div>
  );
}
