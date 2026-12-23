import { supabase } from "../supabase/client";

// Load the household's calendar categories.
export async function getCalendarCategories(householdId) {
  const { data, error } = await supabase
    .from("calendar_categories")
    .select("*")
    .eq("household_id", householdId)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw error;
  return data || [];
}

// Ensure the protected Public Holidays category exists for this household.
export async function ensurePublicHolidaysCategory(householdId) {
  const rows = await getCalendarCategories(householdId);
  const existing = rows.find(
    (category) => category.name?.trim().toLowerCase() === "public holidays"
  );
  if (existing) return existing;

  try {
    return await createCalendarCategory(householdId, {
      name: "Public Holidays",
      color_hex: "#D8B779",
      sort_order: (rows.reduce(
        (highest, item) => Math.max(highest, Number(item.sort_order) || 0),
        0
      ) + 1),
    });
  } catch (error) {
    // If two app views initialise at once, reuse the category created by the other.
    if (error?.code !== "23505") throw error;
    const refreshed = await getCalendarCategories(householdId);
    const created = refreshed.find(
      (category) => category.name?.trim().toLowerCase() === "public holidays"
    );
    if (!created) throw error;
    return created;
  }
}

// Create a category for the active household.
export async function createCalendarCategory(householdId, category) {
  const { data, error } = await supabase
    .from("calendar_categories")
    .insert({
      household_id: householdId,
      name: category.name.trim(),
      color_hex: category.color_hex,
      sort_order: category.sort_order ?? 0,
      is_default: false,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Update a category without changing its household ownership.
export async function updateCalendarCategory(
  categoryId,
  householdId,
  changes
) {
  const safeChanges = {};
  if (Object.prototype.hasOwnProperty.call(changes, "name")) {
    safeChanges.name = changes.name.trim();
  }
  if (Object.prototype.hasOwnProperty.call(changes, "color_hex")) {
    safeChanges.color_hex = changes.color_hex;
  }
  if (Object.prototype.hasOwnProperty.call(changes, "sort_order")) {
    safeChanges.sort_order = changes.sort_order;
  }

  const { data, error } = await supabase
    .from("calendar_categories")
    .update(safeChanges)
    .eq("id", categoryId)
    .eq("household_id", householdId)
    .select()
    .single();

  if (error) throw error;
  return data;
}


// Save the category order chosen in Settings.
export async function updateCalendarCategoryOrder(
  householdId,
  orderedCategoryIds
) {
  const results = await Promise.all(
    orderedCategoryIds.map((categoryId, index) =>
      supabase
        .from("calendar_categories")
        .update({ sort_order: index + 1 })
        .eq("id", categoryId)
        .eq("household_id", householdId)
    )
  );

  const failed = results.find((result) => result.error);
  if (failed?.error) throw failed.error;
}

// Delete a category. PostgreSQL's event foreign key prevents deleting
// categories that are still assigned to calendar events.
export async function deleteCalendarCategory(categoryId, householdId) {
  const { error } = await supabase
    .from("calendar_categories")
    .delete()
    .eq("id", categoryId)
    .eq("household_id", householdId);

  if (error) throw error;
}

// Load events that overlap a selected date range.
export async function getCalendarEvents(householdId, startDate, endDate) {
  const { data, error } = await supabase
    .from("calendar_events")
    .select("*")
    .eq("household_id", householdId)
    .lte("start_date", endDate)
    .gte("end_date", startDate)
    .order("start_date", { ascending: true })
    .order("start_time", { ascending: true, nullsFirst: true });

  if (error) throw error;
  return data || [];
}

// Load all event data needed to correctly expand recurring series.
// We intentionally load all events, including older recurring roots.
export async function getCalendarEventData(householdId) {
  const [eventResult, exceptionResult] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("*")
      .eq("household_id", householdId),

    supabase
      .from("calendar_event_exceptions")
      .select("*")
      .eq("household_id", householdId),
  ]);

  if (eventResult.error) throw eventResult.error;
  if (exceptionResult.error) throw exceptionResult.error;

  const events = eventResult.data || [];
  const eventIds = events.map((event) => event.id);
  let participants = [];

  if (eventIds.length > 0) {
    const { data, error } = await supabase
      .from("calendar_event_participants")
      .select("event_id, profile_id")
      .eq("household_id", householdId)
      .in("event_id", eventIds);

    if (error) throw error;
    participants = data || [];
  }

  const participantsByEvent = {};

  for (const participant of participants) {
    if (!participantsByEvent[participant.event_id]) {
      participantsByEvent[participant.event_id] = [];
    }

    participantsByEvent[participant.event_id].push(
      participant.profile_id
    );
  }

  return {
    events,
    exceptions: exceptionResult.data || [],
    participantsByEvent,
  };
}

// Create a new calendar event.
export async function createCalendarEvent(event) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;

  if (!user) {
    throw new Error("You must be signed in to create an event.");
  }

  const { data, error } = await supabase
    .from("calendar_events")
    .insert({
      ...event,
      created_by: user.id,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Update an existing calendar event.
export async function updateCalendarEvent(
  eventId,
  householdId,
  changes
) {
  const { data, error } = await supabase
    .from("calendar_events")
    .update(changes)
    .eq("id", eventId)
    .eq("household_id", householdId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Delete a calendar event.
export async function deleteCalendarEvent(eventId, householdId) {
  const { error } = await supabase
    .from("calendar_events")
    .delete()
    .eq("id", eventId)
    .eq("household_id", householdId);

  if (error) throw error;
}

// Replace the participant list for an event.
export async function replaceCalendarEventParticipants(
  householdId,
  eventId,
  participantIds
) {
  const { error: deleteError } = await supabase
    .from("calendar_event_participants")
    .delete()
    .eq("household_id", householdId)
    .eq("event_id", eventId);

  if (deleteError) throw deleteError;

  const uniqueIds = [...new Set(participantIds || [])];

  if (uniqueIds.length === 0) return;

  const { error: insertError } = await supabase
    .from("calendar_event_participants")
    .insert(
      uniqueIds.map((profileId) => ({
        household_id: householdId,
        event_id: eventId,
        profile_id: profileId,
      }))
    );

  if (insertError) throw insertError;
}

// Save an exception for one occurrence in a recurring series.
export async function saveCalendarEventException(exception) {
  const { error } = await supabase
    .from("calendar_event_exceptions")
    .upsert(
      {
        ...exception,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "series_event_id,occurrence_date",
      }
    );

  if (error) throw error;
}

// Pending calendar approvals are household-scoped and parent-only via RLS.
export async function getCalendarPendingApprovals(householdId) {
  const { data, error } = await supabase
    .from("calendar_pending_approvals")
    .select("*")
    .eq("household_id", householdId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function markCalendarApprovalApproved(
  approvalId,
  householdId,
  eventId
) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("You must be signed in to approve an event.");

  const { data, error } = await supabase
    .from("calendar_pending_approvals")
    .update({
      status: "approved",
      approved_event_id: eventId,
      approved_by: user.id,
      approved_at: new Date().toISOString(),
    })
    .eq("id", approvalId)
    .eq("household_id", householdId)
    .eq("status", "pending")
    .select()
    .single();

  if (error) throw error;
  return data;
}
