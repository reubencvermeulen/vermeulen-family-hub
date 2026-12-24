
import { supabase } from "../supabase/client";

const TASKS_TABLE = "household_tasks";
const COMPLETIONS_TABLE = "household_task_completions";

/**
 * Load active household tasks.
 */
export async function getHouseholdTasks(householdId) {
  const { data, error } = await supabase
    .from(TASKS_TABLE)
    .select("*")
    .eq("household_id", householdId)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) throw error;

  const tasks = data ?? [];
  if (!tasks.length) return tasks;

  const taskIds = tasks.map((task) => task.id);
  const { data: assignments, error: assignmentError } = await supabase
    .from("household_task_assignees")
    .select("task_id, profile_id")
    .eq("household_id", householdId)
    .in("task_id", taskIds);

  if (assignmentError) throw assignmentError;

  const assignmentsByTask = (assignments ?? []).reduce((result, assignment) => {
    if (!result[assignment.task_id]) result[assignment.task_id] = [];
    result[assignment.task_id].push(assignment.profile_id);
    return result;
  }, {});

  return tasks.map((task) => ({
    ...task,
    assigned_profile_ids: task.item_type === "task"
      ? (assignmentsByTask[task.id] ?? (task.assigned_to_profile_id ? [task.assigned_to_profile_id] : []))
      : (task.assigned_to_profile_id ? [task.assigned_to_profile_id] : []),
  }));
}

/** Save the selected family members for one shared task. */
export async function replaceTaskAssignees(taskId, householdId, profileIds = []) {
  const uniqueProfileIds = [...new Set(profileIds.filter(Boolean))];

  if (uniqueProfileIds.length) {
    const { error: insertError } = await supabase
      .from("household_task_assignees")
      .upsert(
        uniqueProfileIds.map((profileId) => ({
          task_id: taskId,
          household_id: householdId,
          profile_id: profileId,
        })),
        { onConflict: "task_id,profile_id" }
      );
    if (insertError) throw insertError;
  }

  const { data: currentRows, error: readError } = await supabase
    .from("household_task_assignees")
    .select("profile_id")
    .eq("task_id", taskId)
    .eq("household_id", householdId);
  if (readError) throw readError;

  const staleIds = (currentRows ?? [])
    .map((row) => row.profile_id)
    .filter((profileId) => !uniqueProfileIds.includes(profileId));

  if (staleIds.length) {
    const { error: deleteError } = await supabase
      .from("household_task_assignees")
      .delete()
      .eq("task_id", taskId)
      .eq("household_id", householdId)
      .in("profile_id", staleIds);
    if (deleteError) throw deleteError;
  }
}

/** Remove multi-person links when a task is converted to a chore. */
export async function clearTaskAssignees(taskId, householdId) {
  const { error } = await supabase
    .from("household_task_assignees")
    .delete()
    .eq("task_id", taskId)
    .eq("household_id", householdId);
  if (error) throw error;
}

/** Insert several individual chore records in one database request. */
export async function createHouseholdTasks(tasks) {
  const { data, error } = await supabase
    .from(TASKS_TABLE)
    .insert(tasks)
    .select();
  if (error) throw error;
  return data ?? [];
}

/**
 * Load task completions within a date range.
 */
export async function getTaskCompletions(householdId, startDate, endDate) {
  const { data, error } = await supabase
    .from(COMPLETIONS_TABLE)
    .select("*")
    .eq("household_id", householdId)
    .gte("occurrence_date", startDate)
    .lte("occurrence_date", endDate);

  if (error) throw error;

  return data ?? [];
}


/**
 * Load all completion records for a selected set of tasks.
 * Used by the Dashboard to identify completed one-time tasks,
 * including tasks whose due dates are in the past.
 */
export async function getTaskCompletionsForTasks(householdId, taskIds) {
  if (!taskIds?.length) return [];

  const { data, error } = await supabase
    .from(COMPLETIONS_TABLE)
    .select("*")
    .eq("household_id", householdId)
    .in("task_id", taskIds);

  if (error) throw error;

  return data ?? [];
}



/**
 * Load tasks and their completion records together.
 */
export async function getHouseholdTasksWithCompletions(
  householdId,
  startDate,
  endDate
) {
  const [tasks, completions] = await Promise.all([
    getHouseholdTasks(householdId),
    getTaskCompletions(householdId, startDate, endDate),
  ]);

  return { tasks, completions };
}

/**
 * Create a task or chore.
 */
export async function createHouseholdTask(task) {
  const { data, error } = await supabase
    .from(TASKS_TABLE)
    .insert(task)
    .select()
    .single();

  if (error) throw error;

  return data;
}

/**
 * Update an existing task or chore.
 */
export async function updateHouseholdTask(taskId, updates) {
  const { data, error } = await supabase
    .from(TASKS_TABLE)
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq("id", taskId)
    .select()
    .single();

  if (error) throw error;

  return data;
}

/**
 * Permanently delete a task.
 * Its completion records are deleted by the database foreign key.
 */
export async function deleteHouseholdTask(taskId) {
  const { error } = await supabase
    .from(TASKS_TABLE)
    .delete()
    .eq("id", taskId);

  if (error) throw error;
}

/**
 * Record completion for one occurrence of a task.
 */
export async function completeTaskOccurrence({
  householdId,
  taskId,
  occurrenceDate,
  completedByProfileId = null,
}) {
  const { data, error } = await supabase
    .from(COMPLETIONS_TABLE)
    .upsert(
      {
        household_id: householdId,
        task_id: taskId,
        occurrence_date: occurrenceDate,
        completed_by_profile_id: completedByProfileId,
      },
      {
        onConflict: "task_id,occurrence_date",
      }
    )
    .select()
    .single();

  if (error) throw error;

  return data;
}

/**
 * Undo completion for one occurrence.
 */
export async function undoTaskCompletion(taskId, occurrenceDate) {
  const { error } = await supabase
    .from(COMPLETIONS_TABLE)
    .delete()
    .eq("task_id", taskId)
    .eq("occurrence_date", occurrenceDate);

  if (error) throw error;
}

/**
 * Determine whether a task is scheduled for a particular date.
 *
 * Weekly chores repeat on the weekday of their start date.
 */
export function isTaskScheduledForDate(task, date) {
  if (!task || !date) return false;

  if (task.frequency === "one_off") {
    return task.due_date === date;
  }

  if (!task.start_date || date < task.start_date) {
    return false;
  }

  if (task.end_date && date > task.end_date) {
    return false;
  }

  if (task.frequency === "daily") {
    return true;
  }

  if (task.frequency === "weekly") {
    const start = new Date(`${task.start_date}T12:00:00`);
    const current = new Date(`${date}T12:00:00`);

    return start.getDay() === current.getDay();
  }

  return false;
}
