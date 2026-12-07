import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { placeStatus, type PlaceStatus } from "@/lib/place-status";

/** Ids of the places that have at least one member. One cached query for the whole app. */
export function usePlaceIdsWithMembers() {
  return useQuery({
    queryKey: ["place-ids-with-members"],
    staleTime: 1000 * 60 * 10,
    queryFn: async (): Promise<Set<string>> => {
      const { data, error } = await supabase.from("place_members").select("place_id");
      if (error) throw error;
      return new Set((data ?? []).map((r) => r.place_id));
    },
  });
}

export function usePlaceStatus(place: { id: string; is_demo?: boolean | null } | null | undefined): PlaceStatus {
  const { data } = usePlaceIdsWithMembers();
  return placeStatus(place, data);
}
