import { supabase } from "../supabase/client";

const PEOPLE_FIELDS = `
  id,
  household_id,
  family_profile_id,
  full_name,
  birthday_month,
  birthday_day,
  birth_year,
  notes,
  photo_url,
  is_deceased,
  date_of_death,
  family_profile:family_profiles (
    id,
    display_name,
    avatar,
    date_of_birth,
    profile_type
  )
`;

const RELATIONSHIP_FIELDS = `
  id,
  household_id,
  person_id,
  related_person_id,
  relationship_type,
  parentage_type,
  partner_type
`;

export async function getFamilyTreeData(householdId) {
  const [peopleResult, relationshipsResult] = await Promise.all([
    supabase
      .from("family_tree_people")
      .select(PEOPLE_FIELDS)
      .eq("household_id", householdId),
    supabase
      .from("family_tree_relationships")
      .select(RELATIONSHIP_FIELDS)
      .eq("household_id", householdId),
  ]);

  if (peopleResult.error) throw peopleResult.error;
  if (relationshipsResult.error) throw relationshipsResult.error;

  const people = (peopleResult.data || []).map((person) => ({
    ...person,
    display_name:
      person.family_profile?.display_name || person.full_name || "Unnamed person",
    avatar: person.family_profile?.avatar || null,
    profile_type: person.family_profile?.profile_type || "relative",
    date_of_birth: person.family_profile?.date_of_birth || null,
  }));

  return {
    people,
    relationships: relationshipsResult.data || [],
  };
}
