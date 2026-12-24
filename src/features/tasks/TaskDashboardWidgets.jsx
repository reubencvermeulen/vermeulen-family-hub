import React, { useEffect, useMemo, useState } from "react";
import { getFamilyProfiles } from "../../services/household/familyProfileService";
import {
  getHouseholdTasks,
  getTaskCompletions,
  getTaskCompletionsForTasks,
  completeTaskOccurrence,
  undoTaskCompletion,
  isTaskScheduledForDate,
} from "../../services/household/taskService";

function getDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(dateKey, amount) {
  const date = new Date(`${dateKey}T12:00:00`);
  date.setDate(date.getDate() + amount);
  return getDateKey(date);
}

function formatDate(dateKey, options = {}) {
  if (!dateKey) return "";
  return new Date(`${dateKey}T12:00:00`).toLocaleDateString(undefined, options);
}

function getDayHeading(date, today) {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  return formatDate(date, { weekday: "long", day: "numeric", month: "short" });
}

function useTaskDashboardData(householdId) {
  const [tasks, setTasks] = useState([]);
  const [choreCompletions, setChoreCompletions] = useState([]);
  const [taskCompletions, setTaskCompletions] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const today = getDateKey();
  const weekEnd = addDays(today, 6);

  useEffect(() => {
    let active = true;
    async function loadData() {
      if (!householdId) {
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        setError("");
        const [taskData, profileData, choreCompletionData] = await Promise.all([
          getHouseholdTasks(householdId),
          getFamilyProfiles(householdId),
          getTaskCompletions(householdId, today, weekEnd),
        ]);
        const oneOffTaskIds = taskData
          .filter((task) => task.item_type === "task" && task.frequency === "one_off")
          .map((task) => task.id);
        const taskCompletionData = await getTaskCompletionsForTasks(householdId, oneOffTaskIds);
        if (!active) return;
        setTasks(taskData);
        setProfiles(profileData);
        setChoreCompletions(choreCompletionData);
        setTaskCompletions(taskCompletionData);
      } catch (err) {
        if (active) setError(err.message || "Unable to load family items.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => { active = false; };
  }, [householdId, today, weekEnd]);

  return {
    tasks, choreCompletions, setChoreCompletions,
    taskCompletions, setTaskCompletions, profiles,
    loading, error, setError, today,
  };
}

function FamilyAvatar({ profile }) {
  return (
    <span className="dashboard-person-avatar" title={profile ? profile.display_name : "Everyone"} aria-label={profile ? profile.display_name : "Everyone"}>
      {profile?.avatar || "👨‍👩‍👧‍👦"}
    </span>
  );
}

function AssignedPerson({ profile }) {
  return <span className="dashboard-assignee"><FamilyAvatar profile={profile} /><span>{profile?.display_name || "Everyone"}</span></span>;
}

function AssignedPeople({ task, profiles }) {
  const ids = task.assigned_profile_ids ?? (
    task.assigned_to_profile_id ? [task.assigned_to_profile_id] : []
  );
  const assignedProfiles = profiles.filter((profile) => ids.includes(profile.id));
  if (!assignedProfiles.length) return <AssignedPerson profile={null} />;
  return (
    <span className="dashboard-assignees" style={{ display: "inline-flex", flexWrap: "wrap", gap: "5px" }}>
      {assignedProfiles.map((profile) => (
        <AssignedPerson profile={profile} key={profile.id} />
      ))}
    </span>
  );
}

function WidgetKeyboardNavigation({ navigateTo, targetTab = "chores", children, className, label }) {
  return (
    <div
      role="button"
      tabIndex={0}
      className={className}
      onClick={() => navigateTo("tasks", targetTab)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          navigateTo("tasks", targetTab);
        }
      }}
      aria-label={label}
    >
      {children}
    </div>
  );
}

function CompletionButton({ completed, pending, onClick, label }) {
  return (
    <button
      type="button"
      className={`dashboard-task-check ${completed ? "done" : ""}`}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      onKeyDown={(event) => event.stopPropagation()}
      disabled={pending}
      aria-label={label}
      aria-pressed={completed}
      title={label}
    >
      {completed ? "✓" : ""}
    </button>
  );
}

export function ChoresDashboardWidget({ householdId, navigateTo }) {
  const {
    tasks, choreCompletions, setChoreCompletions, profiles,
    loading, error, setError, today,
  } = useTaskDashboardData(householdId);
  const [pendingKeys, setPendingKeys] = useState([]);

  const upcomingChores = useMemo(() => {
    const results = [];
    for (let offset = 0; offset < 7; offset += 1) {
      const date = addDays(today, offset);
      for (const task of tasks) {
        if (task.item_type !== "chore" || !["daily", "weekly"].includes(task.frequency) || !isTaskScheduledForDate(task, date)) continue;
        const completed = choreCompletions.some((item) => item.task_id === task.id && item.occurrence_date === date);
        results.push({ task, date, completed });
      }
    }
    return results.sort((a, b) => a.date.localeCompare(b.date) || Number(a.completed) - Number(b.completed) || a.task.title.localeCompare(b.task.title));
  }, [tasks, choreCompletions, today]);

  const todayChores = upcomingChores.filter((item) => item.date === today);
  const todayCompleted = todayChores.filter((item) => item.completed).length;
  const displayedChores = upcomingChores.slice(0, 6);
  const hiddenCount = Math.max(0, upcomingChores.length - displayedChores.length);
  const groupedChores = displayedChores.reduce((groups, item) => {
    if (!groups[item.date]) groups[item.date] = [];
    groups[item.date].push(item);
    return groups;
  }, {});

  async function toggleChore(task, date, completed) {
    const key = `${task.id}-${date}`;
    if (pendingKeys.includes(key)) return;
    setPendingKeys((current) => [...current, key]);
    setError("");
    try {
      if (completed) {
        await undoTaskCompletion(task.id, date);
        setChoreCompletions((current) => current.filter((item) => !(item.task_id === task.id && item.occurrence_date === date)));
      } else {
        const completion = await completeTaskOccurrence({ householdId, taskId: task.id, occurrenceDate: date, completedByProfileId: (task.assigned_profile_ids ?? (task.assigned_to_profile_id ? [task.assigned_to_profile_id] : [])).length === 1 ? (task.assigned_profile_ids?.[0] ?? task.assigned_to_profile_id) : null });
        setChoreCompletions((current) => [...current.filter((item) => !(item.task_id === task.id && item.occurrence_date === date)), completion]);
      }
    } catch (err) {
      setError(err.message || "Unable to update chore completion.");
    } finally {
      setPendingKeys((current) => current.filter((item) => item !== key));
    }
  }

  return (
    <WidgetKeyboardNavigation navigateTo={navigateTo} className="dashboard-widget task-dashboard-widget chores-dashboard-widget" label="Open Tasks and Chores to view upcoming chores">
      <div className="widget-top"><div className="module-icon">✓</div><span className="widget-link">View all chores →</span></div>
      <div className="widget-title">Upcoming Chores</div>
      <p className="dashboard-widget-description">Daily and weekly family routines.</p>
      {!loading && !error && <div className="dashboard-completion-summary">Today: <strong>{todayCompleted} of {todayChores.length}</strong> chores completed</div>}
      {loading ? <p className="dashboard-widget-message">Loading upcoming chores...</p> : error ? <p className="dashboard-widget-message">{error}</p> : upcomingChores.length === 0 ? (
        <div className="dashboard-widget-empty"><span>🌿</span><p>No recurring chores coming up this week.</p></div>
      ) : (
        <div className="dashboard-chore-groups">
          {Object.entries(groupedChores).map(([date, items]) => (
            <div className="dashboard-chore-day" key={date}>
              <div className="dashboard-chore-day-heading">{getDayHeading(date, today)}</div>
              {items.map(({ task, completed }) => {
                const key = `${task.id}-${date}`;
                return (
                  <div className={`dashboard-chore-item ${completed ? "is-completed" : ""}`} key={key}>
                    <CompletionButton completed={completed} pending={pendingKeys.includes(key)} onClick={() => toggleChore(task, date, completed)} label={completed ? `Mark ${task.title} incomplete` : `Complete ${task.title}`} />
                    <span className="dashboard-chore-name">{task.title}</span>
                    <AssignedPeople task={task} profiles={profiles} />
                  </div>
                );
              })}
            </div>
          ))}
          {hiddenCount > 0 && <div className="dashboard-more-items">+{hiddenCount} more {hiddenCount === 1 ? "chore" : "chores"} this week</div>}
        </div>
      )}
      <div className="widget-status">Tasks & Chores</div>
    </WidgetKeyboardNavigation>
  );
}

export function TasksDashboardWidget({ householdId, navigateTo }) {
  const {
    tasks, taskCompletions, setTaskCompletions, profiles,
    loading, error, setError, today,
  } = useTaskDashboardData(householdId);
  const [pendingKeys, setPendingKeys] = useState([]);

  const allTasks = useMemo(() => tasks.filter((task) => task.item_type === "task" && task.frequency === "one_off"), [tasks]);
  const completedTasks = allTasks.filter((task) => taskCompletions.some((item) => item.task_id === task.id && item.occurrence_date === task.due_date));
  const outstandingTasks = allTasks.filter((task) => !taskCompletions.some((item) => item.task_id === task.id && item.occurrence_date === task.due_date)).sort((a, b) => {
    if (!a.due_date) return 1;
    if (!b.due_date) return -1;
    return a.due_date.localeCompare(b.due_date);
  });
  const displayedTasks = outstandingTasks.slice(0, 5);
  const hiddenCount = Math.max(0, outstandingTasks.length - displayedTasks.length);

  async function toggleTask(task, completed) {
    const date = task.due_date;
    if (!date) return;
    const key = `${task.id}-${date}`;
    if (pendingKeys.includes(key)) return;
    setPendingKeys((current) => [...current, key]);
    setError("");
    try {
      if (completed) {
        await undoTaskCompletion(task.id, date);
        setTaskCompletions((current) => current.filter((item) => !(item.task_id === task.id && item.occurrence_date === date)));
      } else {
        const completion = await completeTaskOccurrence({ householdId, taskId: task.id, occurrenceDate: date, completedByProfileId: (task.assigned_profile_ids ?? (task.assigned_to_profile_id ? [task.assigned_to_profile_id] : [])).length === 1 ? (task.assigned_profile_ids?.[0] ?? task.assigned_to_profile_id) : null });
        setTaskCompletions((current) => [...current.filter((item) => !(item.task_id === task.id && item.occurrence_date === date)), completion]);
      }
    } catch (err) {
      setError(err.message || "Unable to update task completion.");
    } finally {
      setPendingKeys((current) => current.filter((item) => item !== key));
    }
  }

  return (
    <WidgetKeyboardNavigation navigateTo={navigateTo} className="dashboard-widget task-dashboard-widget family-tasks-dashboard-widget" targetTab="tasks" label="Open Tasks and Chores to view family tasks">
      <div className="widget-top"><div className="module-icon">✦</div><span className="widget-link">View all tasks →</span></div>
      <div className="widget-title">Family Tasks</div>
      <p className="dashboard-widget-description">One-time things your family needs to get done.</p>
      {!loading && !error && <div className="dashboard-completion-summary">Completed: <strong>{completedTasks.length} of {allTasks.length}</strong> tasks</div>}
      {loading ? <p className="dashboard-widget-message">Loading family tasks...</p> : error ? <p className="dashboard-widget-message">{error}</p> : outstandingTasks.length === 0 ? (
        <div className="dashboard-widget-empty"><span>🎉</span><p>Everything is up to date. No outstanding tasks!</p></div>
      ) : (
        <div className="dashboard-family-task-list">
          {displayedTasks.map((task) => {
            const overdue = task.due_date && task.due_date < today;
            const dueToday = task.due_date === today;
            const key = `${task.id}-${task.due_date}`;
            return (
              <div className="dashboard-family-task-item" key={task.id}>
                <CompletionButton completed={false} pending={pendingKeys.includes(key)} onClick={() => toggleTask(task, false)} label={`Complete ${task.title}`} />
                <span className="dashboard-family-task-name">{task.title}</span>
                <AssignedPeople task={task} profiles={profiles} />
                <span className={`dashboard-task-due ${overdue ? "overdue" : dueToday ? "due-today" : ""}`}>{overdue ? "Overdue" : dueToday ? "Today" : formatDate(task.due_date, { day: "numeric", month: "short" })}</span>
              </div>
            );
          })}
          {hiddenCount > 0 && <div className="dashboard-more-items">+{hiddenCount} more {hiddenCount === 1 ? "task" : "tasks"}</div>}
        </div>
      )}
      <div className="widget-status">Tasks & Chores</div>
    </WidgetKeyboardNavigation>
  );
}
