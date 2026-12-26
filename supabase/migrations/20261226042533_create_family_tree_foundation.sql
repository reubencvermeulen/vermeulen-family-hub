-- Family Tree foundation: one row per person, with relationships stored separately.
create table if not exists public.family_tree_people (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  family_profile_id uuid null,
  full_name text null,
  birthday_month smallint null,
  birthday_day smallint null,
  birth_year integer null,
  notes text null,
  photo_url text null,
  is_deceased boolean not null default false,
  date_of_death date null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint family_tree_people_id_household_key unique (id, household_id),
  constraint family_tree_people_profile_household_fkey
    foreign key (family_profile_id, household_id)
    references public.family_profiles(id, household_id) on delete cascade,
  constraint family_tree_people_profile_unique unique (household_id, family_profile_id),
  constraint family_tree_people_name_required check (
    family_profile_id is not null or nullif(btrim(full_name), '') is not null
  ),
  constraint family_tree_people_birthday_month_check
    check (birthday_month is null or birthday_month between 1 and 12),
  constraint family_tree_people_birthday_day_check
    check (birthday_day is null or birthday_day between 1 and 31),
  constraint family_tree_people_birthday_pair_check
    check ((birthday_month is null) = (birthday_day is null)),
  constraint family_tree_people_birth_year_check
    check (birth_year is null or birth_year between 1 and 9999),
  constraint family_tree_people_death_date_check
    check (date_of_death is null or is_deceased)
);

create index if not exists family_tree_people_household_idx
  on public.family_tree_people (household_id);

create table if not exists public.family_tree_relationships (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  person_id uuid not null,
  related_person_id uuid not null,
  relationship_type text not null,
  parentage_type text null,
  partner_type text null,
  created_at timestamptz not null default now(),
  constraint family_tree_relationships_person_household_fkey
    foreign key (person_id, household_id)
    references public.family_tree_people(id, household_id) on delete cascade,
  constraint family_tree_relationships_related_person_household_fkey
    foreign key (related_person_id, household_id)
    references public.family_tree_people(id, household_id) on delete cascade,
  constraint family_tree_relationships_not_self_check
    check (person_id <> related_person_id),
  constraint family_tree_relationships_type_check
    check (relationship_type in ('parent_child', 'partner')),
  constraint family_tree_relationships_detail_check
    check (
      (relationship_type = 'parent_child'
        and parentage_type in ('unspecified', 'biological', 'adoptive', 'step', 'guardian')
        and partner_type is null)
      or
      (relationship_type = 'partner'
        and parentage_type is null
        and partner_type in ('spouse', 'partner', 'former_partner')
        and person_id < related_person_id)
    ),
  constraint family_tree_relationships_unique
    unique (household_id, person_id, related_person_id, relationship_type)
);

create index if not exists family_tree_relationships_household_idx
  on public.family_tree_relationships (household_id);

create index if not exists family_tree_relationships_related_idx
  on public.family_tree_relationships (related_person_id, household_id);

alter table public.family_tree_people enable row level security;
alter table public.family_tree_relationships enable row level security;

drop policy if exists "Parents can manage family tree people"
  on public.family_tree_people;
create policy "Parents can manage family tree people"
  on public.family_tree_people
  for all to authenticated
  using (public.is_household_parent(household_id))
  with check (public.is_household_parent(household_id));

drop policy if exists "Parents can manage family tree relationships"
  on public.family_tree_relationships;
create policy "Parents can manage family tree relationships"
  on public.family_tree_relationships
  for all to authenticated
  using (public.is_household_parent(household_id))
  with check (public.is_household_parent(household_id));

grant select, insert, update, delete
  on public.family_tree_people to authenticated;
grant select, insert, update, delete
  on public.family_tree_relationships to authenticated;

-- Link existing household profiles instead of duplicating immediate family members.
insert into public.family_tree_people (household_id, family_profile_id)
select fp.household_id, fp.id
from public.family_profiles fp
where fp.is_active = true
on conflict (household_id, family_profile_id) do nothing;

-- Connect the two existing parent profiles as spouses, using a stable unordered pair.
insert into public.family_tree_relationships
  (household_id, person_id, related_person_id, relationship_type, partner_type)
select
  a.household_id,
  least(a.id, b.id),
  greatest(a.id, b.id),
  'partner',
  'spouse'
from public.family_tree_people a
join public.family_profiles ap
  on ap.id = a.family_profile_id and ap.household_id = a.household_id
join public.family_tree_people b
  on b.household_id = a.household_id and b.id <> a.id
join public.family_profiles bp
  on bp.id = b.family_profile_id and bp.household_id = b.household_id
where ap.profile_type = 'parent'
  and bp.profile_type = 'parent'
  and a.id < b.id
on conflict (household_id, person_id, related_person_id, relationship_type) do nothing;

-- Connect each parent profile to each child profile. "unspecified" avoids
-- assuming biological/adoptive/step status from the existing profile data.
insert into public.family_tree_relationships
  (household_id, person_id, related_person_id, relationship_type, parentage_type)
select
  parent_person.household_id,
  parent_person.id,
  child_person.id,
  'parent_child',
  'unspecified'
from public.family_tree_people parent_person
join public.family_profiles parent_profile
  on parent_profile.id = parent_person.family_profile_id
 and parent_profile.household_id = parent_person.household_id
join public.family_tree_people child_person
  on child_person.household_id = parent_person.household_id
join public.family_profiles child_profile
  on child_profile.id = child_person.family_profile_id
 and child_profile.household_id = child_person.household_id
where parent_profile.profile_type = 'parent'
  and child_profile.profile_type = 'child'
on conflict (household_id, person_id, related_person_id, relationship_type) do nothing;
