
import { supabase } from "../supabase/client";

const PROFILE_FIELDS =
  "id, household_id, display_name, avatar, date_of_birth, profile_type, user_id";

export async function getFamilyProfiles(householdId) {
  const { data, error } = await supabase
    .from("family_profiles")
    .select(PROFILE_FIELDS)
    .eq("household_id", householdId)
    .order("date_of_birth", { ascending: true, nullsFirst: false });

  if (error) {
    throw error;
  }

  return data;
}

export async function addFamilyProfile(profile) {
  const { data, error } = await supabase
    .from("family_profiles")
    .insert(profile)
    .select(PROFILE_FIELDS)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function updateFamilyProfile(profileId, householdId, changes) {
  const { data, error } = await supabase
    .from("family_profiles")
    .update(changes)
    .eq("id", profileId)
    .eq("household_id", householdId)
    .select(PROFILE_FIELDS)
    .single();

  if (error) {
    throw error;
  }

  return data;
}
