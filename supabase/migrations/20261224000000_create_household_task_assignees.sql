-- Allow one shared task to be assigned to multiple family profiles.
-- Chores continue to use household_tasks.assigned_to_profile_id because
-- selecting multiple people creates separate chore records instead.

create table if not exists public.household_task_assignees (
  household_id uuid not null,
  task_id uuid not null,
  profile_id uuid not null,
  created_at timestamptz not null default now(),
  constraint household_task_assignees_pkey primary key (task_id, profile_id),
  constraint household_task_assignees_household_fkey
    foreign key (household_id) references public.households(id) on delete cascade,
  constraint household_task_assignees_task_household_fkey
    foreign key (task_id, household_id)
    references public.household_tasks(id, household_id) on delete cascade,
  constraint household_task_assignees_profile_household_fkey
    foreign key (profile_id, household_id)
    references public.family_profiles(id, household_id) on delete cascade
);

create index if not exists household_task_assignees_household_profile_idx
  on public.household_task_assignees (household_id, profile_id);

alter table public.household_task_assignees enable row level security;

drop policy if exists "Parents can manage household task assignees"
  on public.household_task_assignees;

create policy "Parents can manage household task assignees"
  on public.household_task_assignees
  for all
  to authenticated
  using (public.is_household_parent(household_id))
  with check (public.is_household_parent(household_id));

grant select, insert, update, delete
  on public.household_task_assignees to authenticated;

-- Preserve existing single-person task assignments in the new relationship table.
insert into public.household_task_assignees (household_id, task_id, profile_id)
select household_id, id, assigned_to_profile_id
from public.household_tasks
where item_type = 'task'
  and assigned_to_profile_id is not null
on conflict (task_id, profile_id) do nothing;
