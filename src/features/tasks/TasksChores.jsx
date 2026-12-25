
import React, { useEffect, useMemo, useState } from "react";
import { getFamilyProfiles } from "../../services/household/familyProfileService";
import {
  getHouseholdTasks,
  getTaskCompletions,
  getTaskCompletionsForTasks,
  getHouseholdTasksWithCompletions,
  createHouseholdTask,
  createHouseholdTasks,
  updateHouseholdTask,
  replaceTaskAssignees,
  clearTaskAssignees,
  deleteHouseholdTask,
  completeTaskOccurrence,
  undoTaskCompletion,
  isTaskScheduledForDate,
} from "../../services/household/taskService";
import { getReusableChores } from "../../services/household/reusableChoreService";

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
  return new Date(`${dateKey}T12:00:00`).toLocaleDateString(
    undefined,
    options
  );
}

function getWeekStart(dateKey) {
  const date = new Date(`${dateKey}T12:00:00`);
  date.setDate(date.getDate() - date.getDay());
  return getDateKey(date);
}

function emptyTaskForm(today) {
  return {
    title: "",
    description: "",
    item_type: "chore",
    frequency: "one_off",
    selected_profile_ids: [],
    due_date: today,
    start_date: today,
    end_date: "",
  };
}

function TaskStatus({ completed }) {
  return (
    <span className={`task-status ${completed ? "completed" : "pending"}`}>
      {completed ? "Completed" : "To do"}
    </span>
  );
}

function TaskCard({
  task,
  date,
  profiles,
  completed,
  onToggleComplete,
  onEdit,
  onDelete,
  compact = false,
}) {
  const assignedProfileIds = task.assigned_profile_ids ?? (
    task.assigned_to_profile_id ? [task.assigned_to_profile_id] : []
  );
  const assignees = profiles.filter((profile) => assignedProfileIds.includes(profile.id));

  return (
    <article className={`task-card ${completed ? "task-card-completed" : ""}`}>
      <button
        type="button"
        className={`task-complete-button ${completed ? "is-complete" : ""}`}
        onClick={() => onToggleComplete(task, date, completed)}
        aria-label={completed ? "Undo completion" : "Mark as complete"}
        title={completed ? "Mark as not completed" : "Mark as completed"}
      >
        {completed ? "✓" : ""}
      </button>

      <div className="task-card-main">
        <div className="task-card-title-row">
          <h3>{task.title}</h3>
          <TaskStatus completed={completed} />
        </div>

        {task.description && (
          <p className="task-card-description">{task.description}</p>
        )}

        <div className="task-card-meta">
          <span className={`task-type-label ${task.item_type}`}>
            {task.item_type === "chore" ? "Chore" : "Task"}
          </span>

          <span>
            {task.frequency === "daily"
              ? "Daily"
              : task.frequency === "weekly"
                ? "Weekly"
                : "One-off"}
          </span>

          {assignees.length > 0 ? (
            <span className="task-assignees">
              {assignees.map((assignee) => (
                <span className="task-assignee" key={assignee.id}>
                  <span>{assignee.avatar || "😊"}</span>
                  {assignee.display_name}
                </span>
              ))}
            </span>
          ) : (
            <span>Everyone / unassigned</span>
          )}

          {!compact && task.frequency === "one_off" && (
            <span>Due {formatDate(task.due_date, {
              day: "numeric",
              month: "short",
            })}</span>
          )}
        </div>
      </div>

      <div className="task-card-actions">
        <button type="button" onClick={() => onEdit(task)} aria-label="Edit task">
          Edit
        </button>
        <button
          type="button"
          className="task-delete-button"
          onClick={() => onDelete(task)}
          aria-label="Delete task"
        >
          Delete
        </button>
      </div>
    </article>
  );
}

export function TaskDashboardWidget({ householdId, navigateTo }) {
  const [tasks, setTasks] = useState([]);
  const [completions, setCompletions] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const today = getDateKey();

  useEffect(() => {
    let active = true;

    async function loadWidget() {
      try {
        setLoading(true);
        setError("");

        const endDate = addDays(today, 6);

        const [taskData, profileData] = await Promise.all([
          getHouseholdTasksWithCompletions(householdId, today, endDate),
          getFamilyProfiles(householdId),
        ]);

        if (!active) return;

        setTasks(taskData.tasks);
        setCompletions(taskData.completions);
        setProfiles(profileData);
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load upcoming tasks.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadWidget();

    return () => {
      active = false;
    };
  }, [householdId, today]);

  const upcoming = useMemo(() => {
    const results = [];

    for (let offset = 0; offset < 7; offset += 1) {
      const date = addDays(today, offset);

      for (const task of tasks) {
        if (!isTaskScheduledForDate(task, date)) continue;

        const completion = completions.find(
          (item) =>
            item.task_id === task.id &&
            item.occurrence_date === date
        );

        results.push({
          task,
          date,
          completed: Boolean(completion),
        });
      }
    }

    return results
      .sort((a, b) =>
        a.date.localeCompare(b.date) ||
        Number(a.completed) - Number(b.completed) ||
        a.task.title.localeCompare(b.task.title)
      )
      .slice(0, 5);
  }, [tasks, completions, today]);

  return (
    <button
      type="button"
      className="dashboard-widget task-dashboard-widget"
      onClick={() => navigateTo("tasks")}
    >
      <div className="widget-top">
        <div className="module-icon">✓</div>
        <span className="widget-link">View all tasks →</span>
      </div>

      <div className="widget-title">Upcoming Tasks & Chores</div>

      {loading ? (
        <p>Loading your family's tasks...</p>
      ) : error ? (
        <p>{error}</p>
      ) : upcoming.length === 0 ? (
        <p>Nothing scheduled for the next seven days. Enjoy the breathing room!</p>
      ) : (
        <div className="dashboard-task-list">
          {upcoming.map(({ task, date, completed }) => {
            const assignee = profiles.find(
              (profile) => profile.id === task.assigned_to_profile_id
            );

            return (
              <div className="dashboard-task-item" key={`${task.id}-${date}`}>
                <span className={`dashboard-task-check ${completed ? "done" : ""}`}>
                  {completed ? "✓" : ""}
                </span>
                <span className="dashboard-task-info">
                  <strong className={completed ? "done-text" : ""}>
                    {task.title}
                  </strong>
                  <small>
                    {date === today ? "Today" : formatDate(date, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                    {assignee ? ` · ${assignee.display_name}` : ""}
                  </small>
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="widget-status">Tasks & Chores</div>
    </button>
  );
}

export default function TasksChoresPage({ householdId, initialTab = "chores" }) {
  const today = getDateKey();

  const [tasks, setTasks] = useState([]);
  const [completions, setCompletions] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [activeTab, setActiveTab] = useState(initialTab);
  const [view, setView] = useState("daily");
  const [selectedDate, setSelectedDate] = useState(today);

  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [formData, setFormData] = useState(emptyTaskForm(today));
  const [reusableChores, setReusableChores] = useState([]);

  useEffect(() => {
    if (!householdId) return;
    let cancelled = false;
    getReusableChores(householdId)
      .then((rows) => { if (!cancelled) setReusableChores(rows); })
      .catch((loadError) => {
        console.error("Could not load reusable chores:", loadError);
      });
    return () => { cancelled = true; };
  }, [householdId]);

  const weekStart = getWeekStart(selectedDate);
  const weekDates = Array.from({ length: 7 }, (_, index) =>
    addDays(weekStart, index)
  );

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const rangeStart = view === "weekly" ? weekStart : selectedDate;
      const rangeEnd = view === "weekly" ? addDays(weekStart, 6) : selectedDate;

      const [taskData, profileData] = await Promise.all([
        getHouseholdTasks(householdId),
        getFamilyProfiles(householdId),
      ]);

      // One-off tasks need their completion history across all dates so that
      // overdue, upcoming, and completed tasks can appear in one list.
      // Chores only need completion records for the displayed date range.
      const completionData = activeTab === "tasks"
        ? await getTaskCompletionsForTasks(
            householdId,
            taskData
              .filter((task) => task.item_type === "task" && task.frequency === "one_off")
              .map((task) => task.id)
          )
        : await getTaskCompletions(householdId, rangeStart, rangeEnd);

      setTasks(taskData);
      setCompletions(completionData);
      setProfiles(profileData);
    } catch (err) {
      setError(err.message || "Unable to load tasks and chores.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // loadData is intentionally called when the household or displayed
    // date/view changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [householdId, selectedDate, view, activeTab]);

  function completionFor(taskId, date) {
    return completions.find(
      (item) =>
        item.task_id === taskId &&
        item.occurrence_date === date
    );
  }

  const scheduledItems = useMemo(() => {
    // Tasks are one-off items, not date-filtered occurrences. Keep every task
    // visible and sort unfinished items before completed ones.
    if (activeTab === "tasks") {
      return tasks
        .filter(
          (task) => task.item_type === "task" && task.frequency === "one_off"
        )
        .map((task) => ({
          task,
          date: task.due_date,
          completion: task.due_date
            ? completionFor(task.id, task.due_date)
            : null,
        }))
        .sort((a, b) => {
          const completionOrder = Number(Boolean(a.completion)) - Number(Boolean(b.completion));
          if (completionOrder !== 0) return completionOrder;

          const dateOrder = (a.date || "9999-12-31").localeCompare(b.date || "9999-12-31");
          return dateOrder || a.task.title.localeCompare(b.task.title);
        });
    }

    const dates = view === "weekly" ? weekDates : [selectedDate];
    const results = [];

    for (const date of dates) {
      for (const task of tasks) {
        if (task.item_type !== "chore" || !isTaskScheduledForDate(task, date)) continue;

        results.push({
          task,
          date,
          completion: completionFor(task.id, date),
        });
      }
    }

    return results;
  }, [tasks, completions, selectedDate, view, weekStart, activeTab]);

  const completedCount = scheduledItems.filter(
    (item) => item.completion
  ).length;

  function toggleAssignedProfile(profileId) {
    setFormData((previous) => {
      const selected = previous.selected_profile_ids ?? [];
      const isSelected = selected.includes(profileId);

      // A chore record always belongs to one person. New chores can select
      // several people to create separate records, but editing one chore
      // only reassigns that individual record.
      if (previous.item_type === "chore" && editingTask) {
        return {
          ...previous,
          selected_profile_ids: isSelected ? [] : [profileId],
        };
      }

      return {
        ...previous,
        selected_profile_ids: isSelected
          ? selected.filter((id) => id !== profileId)
          : [...selected, profileId],
      };
    });
  }

  function openAddForm() {
    setEditingTask(null);
    const formDate = activeTab === "tasks" ? today : selectedDate;
    setFormData({
      ...emptyTaskForm(formDate),
      item_type: activeTab === "tasks" ? "task" : "chore",
    });
    setError("");
    setNotice("");
    setShowForm(true);
  }

  function openEditForm(task) {
    setEditingTask(task);
    setFormData({
      title: task.title || "",
      description: task.description || "",
      item_type: task.item_type || "chore",
      frequency: task.frequency || "one_off",
      selected_profile_ids: task.assigned_profile_ids ?? (
        task.assigned_to_profile_id ? [task.assigned_to_profile_id] : []
      ),
      due_date: task.due_date || (activeTab === "tasks" ? today : selectedDate),
      start_date: task.start_date || selectedDate,
      end_date: task.end_date || "",
    });
    setError("");
    setNotice("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingTask(null);
    setFormData(emptyTaskForm(selectedDate));
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!formData.title.trim()) {
      setError("Please enter a title.");
      return;
    }

    if (
      formData.frequency === "one_off" &&
      !formData.due_date
    ) {
      setError("Please choose a due date.");
      return;
    }

    if (
      formData.frequency !== "one_off" &&
      !formData.start_date
    ) {
      setError("Please choose a start date.");
      return;
    }

    if (
      formData.frequency !== "one_off" &&
      formData.end_date &&
      formData.end_date < formData.start_date
    ) {
      setError("The end date cannot be before the start date.");
      return;
    }

    const selectedProfileIds = [...new Set(formData.selected_profile_ids ?? [])];
    const taskData = {
      household_id: householdId,
      title: formData.title.trim(),
      description: formData.description.trim() || null,
      item_type: formData.item_type,
      frequency: formData.frequency,
      // Retain the legacy single-assignee field for compatibility with older
      // records and any remaining consumers. The task assignment table is
      // the source of truth for shared tasks.
      assigned_to_profile_id: selectedProfileIds[0] || null,
      due_date:
        formData.frequency === "one_off" ? formData.due_date : null,
      start_date:
        formData.frequency !== "one_off" ? formData.start_date : null,
      end_date:
        formData.frequency !== "one_off"
          ? formData.end_date || null
          : null,
    };

    try {
      setSaving(true);
      setError("");

      if (editingTask) {
        await updateHouseholdTask(editingTask.id, taskData);

        if (formData.item_type === "task") {
          await replaceTaskAssignees(editingTask.id, householdId, selectedProfileIds);
        } else {
          await clearTaskAssignees(editingTask.id, householdId);
        }
        setNotice("Your changes have been saved.");
      } else if (formData.item_type === "chore") {
        // One selected family member = one independent chore record.
        // With no selection, preserve the household-wide/unassigned option.
        const assigneeIds = selectedProfileIds.length ? selectedProfileIds : [null];
        await createHouseholdTasks(
          assigneeIds.map((profileId) => ({
            ...taskData,
            assigned_to_profile_id: profileId,
          }))
        );
        setNotice(
          assigneeIds.length > 1
            ? `${assigneeIds.length} individual chores have been added.`
            : "Your new item has been added."
        );
      } else {
        const createdTask = await createHouseholdTask(taskData);
        await replaceTaskAssignees(createdTask.id, householdId, selectedProfileIds);
        setNotice("Your new item has been added.");
      }

      closeForm();
      await loadData();
    } catch (err) {
      setError(err.message || "Unable to save this item.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleComplete(task, date, completed) {
    try {
      setError("");
      setNotice("");

      if (completed) {
        await undoTaskCompletion(task.id, date);
      } else {
        await completeTaskOccurrence({
          householdId,
          taskId: task.id,
          occurrenceDate: date,
          completedByProfileId: (task.assigned_profile_ids ?? (task.assigned_to_profile_id ? [task.assigned_to_profile_id] : [])).length === 1 ? (task.assigned_profile_ids?.[0] ?? task.assigned_to_profile_id) : null,
        });
      }

      await loadData();
    } catch (err) {
      setError(err.message || "Unable to update completion.");
    }
  }

  async function handleDelete(task) {
    const confirmed = window.confirm(
      `Delete "${task.title}" and its completion history?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setNotice("");
      await deleteHouseholdTask(task.id);
      setNotice("The item has been deleted.");
      await loadData();
    } catch (err) {
      setError(err.message || "Unable to delete this item.");
    }
  }

  function changeDate(amount) {
    const dayStep = view === "weekly" ? 7 : 1;
    setSelectedDate((current) => addDays(current, amount * dayStep));
  }

  function goToToday() {
    setSelectedDate(today);
  }

  function getDateHeading(date) {
    if (date === today) return "Today";
    if (date === addDays(today, 1)) return "Tomorrow";
    return formatDate(date, {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  }

  return (
    <section className="tasks-page">
      <style>{tasksStyles}</style>

      <div className="tasks-page-header">
        <div className="tasks-page-heading">
          <h1 className="hub-page-title">Tasks &amp; Chores</h1>
          <p>Small responsibilities, shared together.</p>
        </div>

        <div className="tasks-header-actions">
          <nav className="tasks-main-tabs" aria-label="Tasks and chores sections">
            <button
              type="button"
              className={activeTab === "tasks" ? "active" : ""}
              onClick={() => setActiveTab("tasks")}
            >
              Tasks
            </button>
            <button
              type="button"
              className={activeTab === "chores" ? "active" : ""}
              onClick={() => setActiveTab("chores")}
            >
              Chores
            </button>
          </nav>
        </div>
      </div>

      <div className={`tasks-toolbar ${activeTab === "tasks" ? "tasks-toolbar-tasks" : ""}`}>
        {activeTab === "chores" ? (
          <>
            <div className="tasks-view-switch">
              <button
                type="button"
                className={view === "daily" ? "active" : ""}
                onClick={() => setView("daily")}
              >
                Daily
              </button>
              <button
                type="button"
                className={view === "weekly" ? "active" : ""}
                onClick={() => setView("weekly")}
              >
                Weekly
              </button>
            </div>

            <div className="tasks-date-controls">
              <button type="button" onClick={() => changeDate(-1)} aria-label={view === "weekly" ? "Previous week" : "Previous date"}>
                ‹
              </button>
              <button type="button" onClick={goToToday}>Today</button>
              <button type="button" onClick={() => changeDate(1)} aria-label={view === "weekly" ? "Next week" : "Next date"}>
                ›
              </button>
              <strong>
                {view === "daily"
                  ? getDateHeading(selectedDate)
                  : `${formatDate(weekStart, {
                      day: "numeric",
                      month: "short",
                    })} – ${formatDate(addDays(weekStart, 6), {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}`}
              </strong>
              <button type="button" className="tasks-primary-button" onClick={openAddForm}>
                + Add Chore
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="tasks-primary-button" onClick={openAddForm}>
            + Add Task
          </button>
        )}
      </div>

      <div className="tasks-progress-row">
        <div className="tasks-progress">
          <strong>{completedCount} / {scheduledItems.length}</strong>
          <span>completed</span>
        </div>
      </div>

      {error && <div className="tasks-message error">{error}</div>}
      {notice && <div className="tasks-message success">{notice}</div>}

      {loading ? (
        <div className="tasks-empty-state">Loading your family's tasks...</div>
      ) : scheduledItems.length === 0 ? (
        <div className="tasks-empty-state">
          <div className="tasks-empty-icon">✓</div>
          <h2>{activeTab === "tasks" ? "No tasks yet" : "Nothing scheduled here"}</h2>
          <p>
            {activeTab === "tasks"
              ? "Add a task to start building your family's to-do list."
              : "Add a chore, or choose another date to see what's coming up."}
          </p>
          <button className="tasks-primary-button" onClick={openAddForm}>
            + Add {activeTab === "tasks" ? "Task" : "Chore"}
          </button>
        </div>
      ) : activeTab === "tasks" || view === "daily" ? (
        <div className="tasks-list">
          {scheduledItems.map(({ task, date, completion }) => (
            <TaskCard
              key={`${task.id}-${date || "no-date"}`}
              task={task}
              date={date}
              profiles={profiles}
              completed={Boolean(completion)}
              onToggleComplete={handleToggleComplete}
              onEdit={openEditForm}
              onDelete={handleDelete}
            />
          ))}
        </div>
      ) : (
        <div className="tasks-week-grid">
          {weekDates.map((date) => {
            const dayItems = scheduledItems.filter(
              (item) => item.date === date
            );

            return (
              <section className="tasks-day-column" key={date}>
                <div className={`tasks-day-heading ${date === today ? "is-today" : ""}`}>
                  <strong>
                    {formatDate(date, { weekday: "short" })}
                  </strong>
                  <span>{formatDate(date, { day: "numeric", month: "short" })}</span>
                </div>

                {dayItems.length === 0 ? (
                  <p className="tasks-no-day-items">Nothing planned</p>
                ) : (
                  dayItems.map(({ task, completion }) => (
                    <TaskCard
                      key={`${task.id}-${date}`}
                      task={task}
                      date={date}
                      profiles={profiles}
                      completed={Boolean(completion)}
                      onToggleComplete={handleToggleComplete}
                      onEdit={openEditForm}
                      onDelete={handleDelete}
                      compact
                    />
                  ))
                )}
              </section>
            );
          })}
        </div>
      )}

      {showForm && (
        <div
          className="tasks-modal-backdrop"
          onMouseDown={(event) =>
            event.target === event.currentTarget && closeForm()
          }
        >
          <div
            className="tasks-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tasks-form-title"
          >
            <h2 id="tasks-form-title">
              {editingTask ? "Edit Task or Chore" : "Add Task or Chore"}
            </h2>

            <form onSubmit={handleSubmit}>
              <div className="tasks-form-grid">
                <label className="tasks-form-field full">
                  <span>Title</span>
                  <input
                    value={formData.title}
                    onChange={(event) =>
                      setFormData({ ...formData, title: event.target.value })
                    }
                    placeholder="e.g. Tidy bedroom"
                    list={formData.item_type === "chore" && reusableChores.length ? "reusable-chore-options" : undefined}
                    required
                    autoFocus
                  />
                  {formData.item_type === "chore" && reusableChores.length > 0 && (
                    <datalist id="reusable-chore-options">
                      {reusableChores.map((chore) => (
                        <option key={chore.id} value={chore.name} />
                      ))}
                    </datalist>
                  )}
                </label>

                <label className="tasks-form-field">
                  <span>Type</span>
                  <select
                    value={formData.item_type}
                    onChange={(event) =>
                      setFormData((previous) => ({
                        ...previous,
                        item_type: event.target.value,
                        selected_profile_ids: event.target.value === "chore" && editingTask
                          ? (previous.selected_profile_ids ?? []).slice(0, 1)
                          : (previous.selected_profile_ids ?? []),
                      }))
                    }
                  >
                    <option value="chore">Chore</option>
                    <option value="task">Task</option>
                  </select>
                </label>

                <label className="tasks-form-field">
                  <span>Repeat</span>
                  <select
                    value={formData.frequency}
                    onChange={(event) =>
                      setFormData({
                        ...formData,
                        frequency: event.target.value,
                      })
                    }
                  >
                    <option value="one_off">One-off</option>
                    <option value="daily">Every day</option>
                    <option value="weekly">Every week</option>
                  </select>
                </label>

                <div className="tasks-form-field full">
                  <span>Assign to</span>
                  <div className="tasks-family-participants">
                    {profiles.map((profile) => {
                      const selected = (formData.selected_profile_ids ?? []).includes(profile.id);
                      return (
                        <button
                          type="button"
                          key={profile.id}
                          className={`tasks-family-person ${selected ? "selected" : ""}`}
                          onClick={() => toggleAssignedProfile(profile.id)}
                          aria-pressed={selected}
                          disabled={saving}
                        >
                          <span className="tasks-family-person-avatar">{profile.avatar || "😊"}</span>
                          {profile.display_name}
                        </button>
                      );
                    })}
                  </div>
                  <small className="tasks-form-help">
                    {editingTask && formData.item_type === "chore"
                      ? "Choose one person to reassign this individual chore."
                      : formData.item_type === "chore"
                        ? "Select one or more people. A separate chore will be created for each person."
                        : "Select everyone responsible for this task. It will remain one shared task."}
                    {" "}Leave everyone unselected for household-wide / unassigned.
                  </small>
                </div>

                {formData.frequency === "one_off" ? (
                  <label className="tasks-form-field full">
                    <span>Due date</span>
                    <input
                      type="date"
                      value={formData.due_date}
                      onChange={(event) =>
                        setFormData({
                          ...formData,
                          due_date: event.target.value,
                        })
                      }
                      required
                    />
                  </label>
                ) : (
                  <>
                    <label className="tasks-form-field">
                      <span>Start date</span>
                      <input
                        type="date"
                        value={formData.start_date}
                        onChange={(event) =>
                          setFormData({
                            ...formData,
                            start_date: event.target.value,
                          })
                        }
                        required
                      />
                    </label>

                    <label className="tasks-form-field">
                      <span>End date (optional)</span>
                      <input
                        type="date"
                        min={formData.start_date}
                        value={formData.end_date}
                        onChange={(event) =>
                          setFormData({
                            ...formData,
                            end_date: event.target.value,
                          })
                        }
                      />
                    </label>

                    {formData.frequency === "weekly" && (
                      <p className="tasks-form-help full">
                        This chore will repeat on the same weekday as its start
                        date. For example, a chore starting on Monday repeats
                        every Monday.
                      </p>
                    )}
                  </>
                )}

                <label className="tasks-form-field full">
                  <span>Description / instructions (optional)</span>
                  <textarea
                    value={formData.description}
                    onChange={(event) =>
                      setFormData({
                        ...formData,
                        description: event.target.value,
                      })
                    }
                    placeholder="Add any helpful details..."
                    rows={3}
                  />
                </label>
              </div>

              {error && <div className="tasks-message error">{error}</div>}

              <div className="tasks-modal-actions">
                <button
                  type="button"
                  className="tasks-secondary-button"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="tasks-primary-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingTask
                      ? "Save Changes"
                      : "Add Item"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

const tasksStyles = `
.tasks-page { color:#34453a; }
.tasks-page-header { display:flex; justify-content:space-between; align-items:center; gap:20px; margin-bottom:16px; }
.tasks-page-heading { min-width:0; }
.tasks-page-header h1 { margin:0; color:#2d4035; font-family:Georgia,serif; font-size:clamp(25px,3vw,32px); font-weight:700; letter-spacing:-0.8px; }
.tasks-page-header p { margin:3px 0 0; color:#7d8980; font-size:14px; }
.tasks-header-actions { display:flex; align-items:center; justify-content:flex-end; min-width:0; }
.tasks-main-tabs { display:flex; align-items:center; gap:8px; margin:0; padding-bottom:10px; border-bottom:1px solid #e7e9e4; }
.tasks-main-tabs button { border:0; background:transparent; color:#68736a; padding:11px 18px; border-radius:9px; font:inherit; font-weight:600; cursor:pointer; }
.tasks-main-tabs button.active { color:#315d45; background:#eaf1eb; }
.tasks-primary-button { border:1px solid #355c4a; border-radius:9px; background:#355c4a; color:white; padding:11px 16px; font:inherit; cursor:pointer; }
.tasks-primary-button:hover { background:#294a3b; }
.tasks-primary-button:disabled { opacity:.6; cursor:wait; }
.tasks-secondary-button { border:1px solid #dce4dd; border-radius:9px; background:white; color:#405849; padding:10px 15px; font:inherit; cursor:pointer; }
.tasks-toolbar { display:flex; align-items:center; justify-content:space-between; gap:15px; flex-wrap:wrap; margin-bottom:18px; }
.tasks-toolbar-tasks { justify-content:flex-end; }
.tasks-view-switch { display:flex; gap:4px; background:#eaf0eb; padding:4px; border-radius:10px; }
.tasks-view-switch button { border:0; background:transparent; color:#607166; padding:8px 16px; border-radius:7px; cursor:pointer; font:inherit; }
.tasks-view-switch button.active { background:white; color:#355c4a; box-shadow:0 1px 4px rgba(0,0,0,.08); font-weight:700; }
.tasks-date-controls { display:flex; align-items:center; gap:7px; flex-wrap:wrap; }
.tasks-date-controls button { border:1px solid #dce4dd; background:white; color:#405849; border-radius:8px; padding:8px 12px; cursor:pointer; font:inherit; }
.tasks-date-controls strong { margin:0 7px; }
.tasks-date-controls .tasks-primary-button { border:1px solid #355c4a; background:#355c4a; color:#fff; padding:10px 15px; margin-left:5px; }
.tasks-date-controls .tasks-primary-button:hover { background:#294a3b; }
.tasks-progress-row { display:flex; justify-content:flex-end; margin:-4px 0 14px; }
.tasks-progress { display:flex; align-items:baseline; gap:6px; color:#78857b; font-size:12px; }
.tasks-progress strong { color:#355c4a; font-size:18px; }
.tasks-message { padding:11px 13px; border-radius:8px; margin:12px 0; font-size:13px; }
.tasks-message.error { color:#a33d3d; background:#fff2f1; }
.tasks-message.success { color:#355c4a; background:#edf5ee; }
.tasks-empty-state { background:white; border:1px solid #e5ebe6; border-radius:15px; padding:45px 20px; text-align:center; color:#77847b; }
.tasks-empty-state h2 { margin:12px 0 6px; color:#34453a; font-size:20px; }
.tasks-empty-state p { margin:0 auto 18px; max-width:440px; line-height:1.5; }
.tasks-empty-icon { width:48px; height:48px; display:grid; place-items:center; margin:auto; border-radius:50%; background:#edf4ee; color:#355c4a; font-size:25px; }
.tasks-list { display:flex; flex-direction:column; gap:10px; }
.task-card { display:flex; align-items:center; gap:13px; background:white; border:1px solid #e5ebe6; border-radius:12px; padding:14px; box-shadow:0 2px 8px rgba(35,65,45,.025); min-width:0; }
.task-card-completed { background:#fbfcfb; }
.task-complete-button { flex:0 0 25px; width:25px; height:25px; border:2px solid #b9c8bc; border-radius:50%; background:white; color:white; cursor:pointer; font-weight:700; display:grid; place-items:center; padding:0; }
.task-complete-button.is-complete { background:#527d60; border-color:#527d60; }
.task-card-main { flex:1; min-width:0; }
.task-card-title-row { display:flex; align-items:center; gap:9px; flex-wrap:wrap; }
.task-card-title-row h3 { margin:0; font-size:15px; font-weight:700; color:#34453a; }
.task-card-completed .task-card-title-row h3 { color:#89958c; text-decoration:line-through; }
.task-status { border-radius:20px; padding:3px 7px; font-size:10px; font-weight:700; }
.task-status.pending { background:#f3f5ef; color:#718071; }
.task-status.completed { background:#eaf3eb; color:#527d60; }
.task-card-description { margin:5px 0 0; color:#77847b; font-size:12px; line-height:1.45; }
.task-card-meta { display:flex; align-items:center; flex-wrap:wrap; gap:7px 12px; margin-top:8px; color:#859087; font-size:11px; }
.task-type-label { border-radius:5px; padding:3px 6px; font-weight:700; }
.task-type-label.chore { background:#eef3ed; color:#55715c; }
.task-type-label.task { background:#f1eff8; color:#74658d; }
.task-assignee { display:inline-flex; align-items:center; gap:4px; }
.task-card-actions { display:flex; align-items:center; gap:6px; }
.task-card-actions button { border:1px solid #dce4dd; background:white; color:#526357; border-radius:7px; padding:6px 9px; cursor:pointer; font-size:12px; }
.task-card-actions button.task-delete-button { color:#a34d49; border-color:#f0d9d6; }
.tasks-week-grid { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:9px; align-items:start; }
.tasks-day-column { min-width:0; background:#f9fbf9; border:1px solid #e5ebe6; border-radius:11px; padding:9px; min-height:150px; }
.tasks-day-heading { display:flex; flex-direction:column; gap:2px; padding:3px 3px 10px; margin-bottom:8px; border-bottom:1px solid #e5ebe6; color:#68766b; font-size:12px; }
.tasks-day-heading strong { font-size:13px; color:#34453a; }
.tasks-day-heading.is-today strong { color:#477554; }
.tasks-no-day-items { color:#a0aaa2; font-size:11px; line-height:1.4; }
.tasks-day-column .task-card { padding:8px 6px; gap:6px; margin-bottom:7px; align-items:flex-start; }
.tasks-day-column .task-complete-button { flex-basis:19px; width:19px; height:19px; }
.tasks-day-column .task-card-title-row { display:block; }
.tasks-day-column .task-card-title-row h3 { font-size:11px; line-height:1.35; overflow-wrap:anywhere; }
.tasks-day-column .task-status { display:inline-block; margin-top:4px; font-size:9px; }
.tasks-day-column .task-card-meta { font-size:10px; gap:4px; }
.tasks-day-column .task-card-actions { flex-direction:column; }
.tasks-day-column .task-card-actions button { font-size:10px; padding:4px 5px; }
.tasks-modal-backdrop { position:fixed; inset:0; z-index:1100; background:rgba(20,35,26,.45); display:flex; align-items:center; justify-content:center; padding:18px; }
.tasks-modal { width:min(570px,100%); max-height:90vh; overflow:auto; background:white; border-radius:16px; padding:23px; box-shadow:0 15px 50px rgba(0,0,0,.18); }
.tasks-modal h2 { margin:0 0 19px; font-family:Georgia,serif; font-weight:500; font-size:26px; color:#34453a; }
.tasks-form-grid { display:grid; grid-template-columns:1fr 1fr; gap:13px; }
.tasks-form-field { display:flex; flex-direction:column; gap:6px; min-width:0; color:#526357; font-size:13px; font-weight:600; }
.tasks-form-field.full,.tasks-form-help.full { grid-column:1/-1; }
.tasks-form-field input,.tasks-form-field select,.tasks-form-field textarea { width:100%; box-sizing:border-box; border:1px solid #dce4dd; border-radius:8px; padding:10px; color:#34453a; background:white; font:inherit; font-weight:400; }
.tasks-form-field textarea { resize:vertical; }
.tasks-form-help { margin:0; color:#7b887e; font-size:12px; line-height:1.5; }
.tasks-family-participants { display:flex; flex-wrap:wrap; gap:8px; }
.tasks-family-person { display:flex; align-items:center; gap:6px; padding:7px 11px; border:1px solid #dce5dc; border-radius:20px; background:#fff; color:#405849; font:inherit; font-size:12px; font-weight:500; cursor:pointer; }
.tasks-family-person.selected { border-color:#8eaa91; background:#edf3ec; }
.tasks-family-person:disabled { opacity:.6; cursor:default; }
.tasks-family-person-avatar { font-size:18px; line-height:1; }
.task-assignees { display:inline-flex; flex-wrap:wrap; gap:6px; }
.task-assignees .task-assignee { margin:0; }
.tasks-modal-actions { display:flex; justify-content:flex-end; gap:8px; margin-top:20px; }
@media(max-width:1100px) { .tasks-week-grid { grid-template-columns:repeat(4,minmax(0,1fr)); } }
@media(max-width:760px) { .tasks-page-header { align-items:flex-start; flex-direction:column; gap:12px; margin-bottom:14px; } .tasks-header-actions { width:100%; justify-content:flex-start; } .tasks-main-tabs { width:100%; } }
@media(max-width:700px) { .tasks-toolbar { align-items:flex-start; flex-direction:column; } .tasks-date-controls { width:100%; } .tasks-date-controls strong { flex:1; } .tasks-date-controls .tasks-primary-button { margin-left:auto; } .tasks-week-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } .task-card { align-items:flex-start; flex-wrap:wrap; } .task-card-actions { margin-left:auto; } }
@media(max-width:650px) { .tasks-main-tabs { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:3px; } .tasks-main-tabs button { min-width:0; padding:10px 5px; font-size:12px; } }
@media(max-width:430px) { .tasks-week-grid { grid-template-columns:1fr; } .tasks-form-grid { grid-template-columns:1fr; } .tasks-form-field.full,.tasks-form-help.full { grid-column:auto; } .tasks-modal { padding:17px; } }
`;
