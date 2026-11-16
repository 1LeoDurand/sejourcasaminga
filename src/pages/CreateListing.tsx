import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, ArrowLeft } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useAuth } from "@/contexts/AuthContext";
import { useMyPlaces } from "@/hooks/use-places";
import { useCreateListing } from "@/hooks/use-listings";
import { useProfile } from "@/hooks/use-profile";
import { toast } from "@/hooks/use-toast";
import { RELATIONSHIP_LABELS } from "@/data/demo";
import { LISTING_TYPE_META, LISTING_TYPE_ORDER } from "@/lib/listing-types";
import ChipChecklist from "@/components/ChipChecklist";
import { HOUSE_RULE_OPTIONS, HIGHLIGHT_OPTIONS, cleanStringList } from "@/lib/listing-options";
import PointsValueField from "@/components/PointsValueField";
import { suggestPointsPerNight } from "@/lib/points-valuation";
import SEO from "@/components/SEO";
import type { Database } from "@/integrations/supabase/types";

// All supported exchange modes with their French labels
const EXCHANGE_MODE_OPTIONS: { value: string; label: string }[] = [
  { value: "free", label: "Accueil gratuit" },
  { value: "reciprocal", label: "Échange réciproque" },
  { value: "points", label: "Réglé en points" },
  { value: "other", label: "Autre arrangement" },
];

type ListingType = Database["public"]["Enums"]["listing_type"];
type CollectiveRelationship = Database["public"]["Enums"]["collective_relationship"];

const RELATIONSHIPS = Object.entries(RELATIONSHIP_LABELS) as [CollectiveRelationship, string][];

const CreateListing = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const { data: myPlaces } = useMyPlaces(user?.id);
  const { data: profile } = useProfile(user?.id);
  const createListing = useCreateListing();

  const profileIncomplete = !profile?.bio || profile.bio.trim().length < 20;
  const missingAvatar = !profile?.avatar_url;

  const [placeId, setPlaceId] = useState(params.get("place") || "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [listingType, setListingType] = useState<ListingType>("private_room");
  const [relationship, setRelationship] = useState<CollectiveRelationship>("personal");
  const [capacity, setCapacity] = useState("2");
  const [pointsPerNight, setPointsPerNight] = useState(10);

  // Linked place drives the points suggestion (attractiveness + shared amenities).
  const selectedPlace = (myPlaces ?? []).find((pm: any) => pm.place_id === placeId)?.places as any;
  const amenitiesCount = selectedPlace?.shared_amenities?.length ?? 0;
  const attractionLevel = selectedPlace?.attraction_level ?? "standard";
  // Default: all modes accepted
  const [acceptedExchangeTypes, setAcceptedExchangeTypes] = useState<string[]>(["free", "reciprocal", "points", "other"]);
  const [autonomyLevel, setAutonomyLevel] = useState("");
  const [collectiveAccess, setCollectiveAccess] = useState("");
  const [interactionLevel, setInteractionLevel] = useState("");
  const [availabilityNotes, setAvailabilityNotes] = useState("");
  const [highlights, setHighlights] = useState<string[]>([]);
  const [rules, setRules] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  // Toggle a single exchange mode in/out of the accepted list
  const toggleExchangeMode = (value: string, checked: boolean) => {
    setAcceptedExchangeTypes((prev) => {
      if (checked) return prev.includes(value) ? prev : [...prev, value];
      // Enforce at least one mode selected
      const next = prev.filter((v) => v !== value);
      return next.length === 0 ? prev : next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return navigate("/auth");
    setLoading(true);

    try {
      const listing = await createListing.mutateAsync({
        host_id: user.id,
        place_id: placeId,
        title,
        description,
        listing_type: listingType,
        collective_relationship: relationship,
        capacity: parseInt(capacity) || 2,
        points_per_night: Math.max(pointsPerNight, 0),
        points_suggested: suggestPointsPerNight({
          capacity: parseInt(capacity) || 2,
          listingType,
          amenitiesCount,
          attractionLevel,
        }),
        accepted_exchange_types: acceptedExchangeTypes,
        autonomy_level: autonomyLevel,
        collective_access: collectiveAccess,
        interaction_level: interactionLevel,
        availability_notes: availabilityNotes,
        highlights: cleanStringList(highlights),
        practical_rules: cleanStringList(rules),
      } as any);

      toast({ title: "Séjour créé !", description: "Indiquez maintenant vos disponibilités." });
      // Availabilities need an existing listing id: continue on the edit page, calendar first.
      navigate(`/edit-listing/${listing.id}?dispos=1`);
    } catch (error: any) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (!myPlaces || myPlaces.length === 0) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="container max-w-xl py-16 px-4 text-center">
          <h1 className="text-2xl font-serif text-foreground mb-2">Connectez-vous d'abord à un lieu</h1>
          <p className="text-muted-foreground mb-6">
            Sur Casa Minga, un séjour est toujours rattaché à un lieu collectif.
            Rejoignez ou créez un lieu pour pouvoir proposer un séjour.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Button onClick={() => navigate("/onboarding")}>Rejoindre ou créer un lieu</Button>
            <Button variant="outline" onClick={() => navigate("/discover")}>Explorer les lieux</Button>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (profileIncomplete || missingAvatar) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="container max-w-xl py-16 px-4 text-center">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 mb-6">
            <h2 className="text-lg font-medium text-amber-900 mb-2">Complétez votre profil d'abord</h2>
            <p className="text-sm text-amber-800 mb-4">
              Pour proposer un séjour, votre profil doit avoir :
            </p>
            <ul className="text-sm text-amber-800 text-left space-y-1 mb-4">
              {missingAvatar && <li>• Une photo de profil</li>}
              {profileIncomplete && <li>• Une présentation d'au moins 20 caractères</li>}
            </ul>
            <p className="text-xs text-amber-700 mb-4">
              Cela rassure les hôtes et augmente vos chances d'être accepté.
            </p>
            <Button onClick={() => navigate("/edit-profile")}>Compléter mon profil</Button>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <SEO title="Proposer un séjour | Casa Minga" noindex />
      <Navbar />
      <div className="container max-w-xl py-8 px-4">
        <button onClick={() => navigate(-1)} className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Retour
        </button>

        <h1 className="text-2xl text-foreground mb-1">Proposer un séjour</h1>
        <p className="text-sm text-muted-foreground mb-8">Décrivez ce que vous proposez aux voyageurs.</p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <Label>Lieu *</Label>
            <Select value={placeId} onValueChange={setPlaceId} required>
              <SelectTrigger><SelectValue placeholder="Choisir un lieu" /></SelectTrigger>
              <SelectContent>
                {myPlaces.map((pm: any) => (
                  <SelectItem key={pm.place_id} value={pm.place_id}>{pm.places?.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="title">Titre du séjour *</Label>
            <Input id="title" placeholder="ex: Appartement de Philippe au Lavoir" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div>
            <Label>Type de séjour *</Label>
            <Select value={listingType} onValueChange={(v) => setListingType(v as ListingType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {LISTING_TYPE_ORDER.map((key) => {
                  const meta = LISTING_TYPE_META[key];
                  const Icon = meta.icon;
                  return (
                    <SelectItem key={key} value={key}>
                      <span className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-primary shrink-0" />
                        {meta.label}
                      </span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            <p className="mt-1 text-xs text-muted-foreground">
              {LISTING_TYPE_META[listingType].shortDescription}
            </p>
          </div>
          <div>
            <Label>Relation avec le collectif</Label>
            <Select value={relationship} onValueChange={(v) => setRelationship(v as CollectiveRelationship)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {RELATIONSHIPS.map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" placeholder="Décrivez votre espace..." value={description} onChange={(e) => setDescription(e.target.value)} rows={4} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="capacity">Capacité (voyageurs)</Label>
              <Input id="capacity" type="number" min="1" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Modes d'échange acceptés *</Label>
            <p className="mt-0.5 mb-2 text-xs text-muted-foreground">Au moins un mode requis. Les voyageurs ne pourront choisir que parmi ces options.</p>
            <div className="space-y-2">
              {EXCHANGE_MODE_OPTIONS.map((opt) => (
                <label key={opt.value} className="flex items-center gap-2 text-sm cursor-pointer select-none">
                  <Checkbox
                    checked={acceptedExchangeTypes.includes(opt.value)}
                    onCheckedChange={(checked) => toggleExchangeMode(opt.value, Boolean(checked))}
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>
          {acceptedExchangeTypes.includes("points") && (
            <div>
              <Label>Points / nuit</Label>
              <PointsValueField
                capacity={parseInt(capacity) || 2}
                listingType={listingType}
                amenitiesCount={amenitiesCount}
                attractionLevel={attractionLevel}
                value={pointsPerNight}
                onChange={setPointsPerNight}
              />
            </div>
          )}
          <div>
            <Label htmlFor="autonomy">Niveau d'autonomie</Label>
            <Input id="autonomy" placeholder="ex: Totalement autonome" value={autonomyLevel} onChange={(e) => setAutonomyLevel(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="access">Accès aux espaces communs</Label>
            <Input id="access" placeholder="ex: Jardin, cuisine, buanderie" value={collectiveAccess} onChange={(e) => setCollectiveAccess(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="interaction">Niveau d'interaction</Label>
            <Input id="interaction" placeholder="ex: Optionnel, apéro du vendredi" value={interactionLevel} onChange={(e) => setInteractionLevel(e.target.value)} />
          </div>
          <div>
            <Label>Points forts</Label>
            <p className="mt-0.5 mb-2 text-xs text-muted-foreground">Cochez ce que les voyageurs vont adorer (6 au maximum).</p>
            <ChipChecklist options={HIGHLIGHT_OPTIONS} value={highlights} onChange={setHighlights} addLabel="Ajouter un point fort" max={6} />
          </div>
          <div>
            <Label>Règles de la maison</Label>
            <p className="mt-0.5 mb-2 text-xs text-muted-foreground">Cochez les règles qui s'appliquent chez vous.</p>
            <ChipChecklist options={HOUSE_RULE_OPTIONS} value={rules} onChange={setRules} addLabel="Ajouter une règle" />
          </div>
          <div>
            <Label htmlFor="availability">Précisions sur les disponibilités (facultatif)</Label>
            <p className="mt-0.5 mb-1 text-xs text-muted-foreground">Vous choisirez vos dates sur un calendrier juste après la publication.</p>
            <Textarea id="availability" placeholder="ex. : une semaine sur deux" value={availabilityNotes} onChange={(e) => setAvailabilityNotes(e.target.value)} rows={2} />
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={loading || !placeId || !title}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Publier le séjour
          </Button>
        </form>
      </div>
      <Footer />
    </div>
  );
};

export default CreateListing;
