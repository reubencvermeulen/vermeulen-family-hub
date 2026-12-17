
import { supabase } from "../supabase/client";

// Load the household's calendar categories.
export async function getCalendarCategories(householdId) {
  const { data, error } = await supabase
    .from("calendar_categories")
    .select("*")
    .eq("household_id", householdId)
    .order("sort_order", { ascending: true });

  if (error) {
    throw error;
  }

  return data;
}

// Load events that overlap the selected date range.
export async function getCalendarEvents(
  householdId,
  startDate,
  endDate
) {
  const { data, error } = await supabase
    .from("calendar_events")
    .select("*")
    .eq("household_id", householdId)
    .lte("start_date", endDate)
    .gte("end_date", startDate)
    .order("start_date", { ascending: true })
    .order("start_time", { ascending: true, nullsFirst: true });

  if (error) {
    throw error;
  }

  return data;
}

// Create a new calendar event.
export async function createCalendarEvent(event) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }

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

  if (error) {
    throw error;
  }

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

  if (error) {
    throw error;
  }

  return data;
}

// Delete a calendar event.
export async function deleteCalendarEvent(eventId, householdId) {
  const { error } = await supabase
    .from("calendar_events")
    .delete()
    .eq("id", eventId)
    .eq("household_id", householdId);

  if (error) {
    throw error;
  }
}
