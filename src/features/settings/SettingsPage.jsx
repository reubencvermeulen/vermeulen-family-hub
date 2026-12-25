import { useEffect, useState } from "react";
import FamilyMembersPage from "../family-members/FamilyMembersPage";
import useKitchenCalendar from "../kitchen/hooks/useKitchenCalendar";
import {
  createCalendarCategory,
  deleteCalendarCategory,
  getCalendarCategories,
  ensurePublicHolidaysCategory,
  updateCalendarCategory,
  updateCalendarCategoryOrder,
} from "../../services/household/calendarService";
import "./calendarCategorySettings.css";
import "./reusableChoreSettings.css";
import {
  createReusableChore,
  deleteReusableChore,
  getReusableChores,
  updateReusableChore,
} from "../../services/household/reusableChoreService";

const DEFAULT_CATEGORY_COLOR = "#A6AAA6";

function isBirthdayCategory(category) {
  return ["birthday", "birthdays"].includes(
    category.name?.trim().toLowerCase()
  );
}

function isPublicHolidaysCategory(category) {
  return category.name?.trim().toLowerCase() === "public holidays";
}

function isProtectedCategory(category) {
  return isBirthdayCategory(category) || isPublicHolidaysCategory(category);
}

function categoryErrorMessage(error) {
  if (error?.code === "23505") {
    return "A category with that name already exists. Please choose another name.";
  }

  if (error?.code === "23503") {
    return "This category is assigned to existing events. Reassign those events before deleting it.";
  }

  return error?.message || "Something went wrong. Please try again.";
}

function SettingsPage({ householdId }) {
  const [showFamilyMembers, setShowFamilyMembers] = useState(false);
  const [showWeeklyThemes, setShowWeeklyThemes] = useState(false);
  const [themeDrafts, setThemeDrafts] = useState({});
  const [themeError, setThemeError] = useState("");
  const [themeMessage, setThemeMessage] = useState("");

  const [showCategories, setShowCategories] = useState(false);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesSaving, setCategoriesSaving] = useState(false);
  const [categoryError, setCategoryError] = useState("");
  const [categoryMessage, setCategoryMessage] = useState("");
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryName, setCategoryName] = useState("");
  const [categoryColor, setCategoryColor] = useState(
    DEFAULT_CATEGORY_COLOR
  );
  const [draggedCategoryId, setDraggedCategoryId] = useState(null);

  const [showReusableChores, setShowReusableChores] = useState(false);
  const [reusableChores, setReusableChores] = useState([]);
  const [reusableChoresLoading, setReusableChoresLoading] = useState(false);
  const [reusableChoresSaving, setReusableChoresSaving] = useState(false);
  const [reusableChoreName, setReusableChoreName] = useState("");
  const [editingReusableChore, setEditingReusableChore] = useState(null);
  const [reusableChoreError, setReusableChoreError] = useState("");
  const [reusableChoreMessage, setReusableChoreMessage] = useState("");

  const calendar = useKitchenCalendar(householdId);

  const {
    weeklyThemes,
    weekdays,
    loading,
    error,
    saving,
    saveWeeklyTheme,
  } = calendar;

  useEffect(() => {
    if (!showCategories || !householdId) return;

    let cancelled = false;

    async function loadCategories() {
      setCategoriesLoading(true);
      setCategoryError("");

      try {
        await ensurePublicHolidaysCategory(householdId);
        const rows = await getCalendarCategories(householdId);

        if (!cancelled) {
          setCategories(rows);
        }
      } catch (loadError) {
        if (!cancelled) {
          setCategoryError(categoryErrorMessage(loadError));
        }
      } finally {
        if (!cancelled) {
          setCategoriesLoading(false);
        }
      }
    }

    loadCategories();

    return () => {
      cancelled = true;
    };
  }, [showCategories, householdId]);

  useEffect(() => {
    if (!showReusableChores || !householdId) return;

    let cancelled = false;
    async function loadReusableChores() {
      setReusableChoresLoading(true);
      setReusableChoreError("");
      try {
        const rows = await getReusableChores(householdId);
        if (!cancelled) setReusableChores(rows);
      } catch (loadError) {
        if (!cancelled) setReusableChoreError(loadError.message || "Could not load reusable chores.");
      } finally {
        if (!cancelled) setReusableChoresLoading(false);
      }
    }

    loadReusableChores();
    return () => { cancelled = true; };
  }, [showReusableChores, householdId]);

  function openReusableChores() {
    setEditingReusableChore(null);
    setReusableChoreName("");
    setReusableChoreError("");
    setReusableChoreMessage("");
    setShowReusableChores(true);
  }

  async function refreshReusableChores() {
    const rows = await getReusableChores(householdId);
    setReusableChores(rows);
  }

  async function handleSaveReusableChore(event) {
    event.preventDefault();
    const name = reusableChoreName.trim();
    if (!name) {
      setReusableChoreError("Please enter a chore name.");
      return;
    }
    if (name.length > 80) {
      setReusableChoreError("Chore names must be 80 characters or fewer.");
      return;
    }

    setReusableChoresSaving(true);
    setReusableChoreError("");
    setReusableChoreMessage("");
    try {
      if (editingReusableChore) {
        await updateReusableChore(editingReusableChore.id, name);
        setReusableChoreMessage("Reusable chore updated.");
      } else {
        const nextSortOrder = reusableChores.reduce(
          (highest, item) => Math.max(highest, Number(item.sort_order) || 0), 0
        ) + 1;
        await createReusableChore(householdId, name, nextSortOrder);
        setReusableChoreMessage("Reusable chore added.");
      }
      await refreshReusableChores();
      setEditingReusableChore(null);
      setReusableChoreName("");
    } catch (saveError) {
      setReusableChoreError(saveError?.code === "23505"
        ? "That reusable chore already exists."
        : saveError.message || "Could not save this reusable chore.");
    } finally {
      setReusableChoresSaving(false);
    }
  }

  function startEditingReusableChore(chore) {
    setEditingReusableChore(chore);
    setReusableChoreName(chore.name);
    setReusableChoreError("");
    setReusableChoreMessage("");
  }

  async function handleDeleteReusableChore(chore) {
    if (!window.confirm(`Delete “${chore.name}” from your reusable chores? Existing chores will not be affected.`)) return;
    setReusableChoresSaving(true);
    setReusableChoreError("");
    setReusableChoreMessage("");
    try {
      await deleteReusableChore(chore.id);
      await refreshReusableChores();
      if (editingReusableChore?.id === chore.id) {
        setEditingReusableChore(null);
        setReusableChoreName("");
      }
      setReusableChoreMessage("Reusable chore deleted.");
    } catch (deleteError) {
      setReusableChoreError(deleteError.message || "Could not delete this reusable chore.");
    } finally {
      setReusableChoresSaving(false);
    }
  }

  function openWeeklyThemes() {
    setThemeDrafts({ ...weeklyThemes });
    setThemeError("");
    setThemeMessage("");
    setShowWeeklyThemes(true);
  }

  function closeWeeklyThemes() {
    setShowWeeklyThemes(false);
    setThemeError("");
  }

  async function handleSaveThemes(event) {
    event.preventDefault();

    setThemeError("");
    setThemeMessage("");

    try {
      for (const weekday of weekdays) {
        const original = weeklyThemes[weekday] || "";
        const next = themeDrafts[weekday] ?? original;

        if (next.trim() !== original.trim()) {
          await saveWeeklyTheme(weekday, next);
        }
      }

      setThemeMessage("Your weekly themes have been saved.");
      setShowWeeklyThemes(false);
    } catch (saveError) {
      setThemeError(
        saveError.message || "Could not save weekly themes."
      );
    }
  }

  function openCategoryManager() {
    setEditingCategory(null);
    setCategoryName("");
    setCategoryColor(DEFAULT_CATEGORY_COLOR);
    setCategoryError("");
    setCategoryMessage("");
    setShowCategories(true);
  }

  function closeCategoryManager() {
    if (categoriesSaving) return;

    setShowCategories(false);
    setEditingCategory(null);
    setCategoryError("");
  }

  function startNewCategory() {
    setEditingCategory(null);
    setCategoryName("");
    setCategoryColor(DEFAULT_CATEGORY_COLOR);
    setCategoryError("");
    setCategoryMessage("");
  }

  function startEditingCategory(category) {
    setEditingCategory(category);
    setCategoryName(category.name);
    setCategoryColor(
      category.color_hex || DEFAULT_CATEGORY_COLOR
    );
    setCategoryError("");
    setCategoryMessage("");
  }

  async function refreshCategories() {
    const rows = await getCalendarCategories(householdId);
    setCategories(rows);
  }

  async function handleSaveCategory(event) {
    event.preventDefault();

    const trimmedName = categoryName.trim();

    if (!trimmedName) {
      setCategoryError("Please enter a category name.");
      return;
    }

    if (trimmedName.length > 40) {
      setCategoryError(
        "Category names must be 40 characters or fewer."
      );
      return;
    }

    setCategoriesSaving(true);
    setCategoryError("");
    setCategoryMessage("");

    try {
      if (editingCategory) {
        await updateCalendarCategory(
          editingCategory.id,
          householdId,
          {
            name: isProtectedCategory(editingCategory)
              ? editingCategory.name
              : trimmedName,
            color_hex: categoryColor,
          }
        );

        setCategoryMessage("Category updated.");
      } else {
        const nextSortOrder =
          categories.reduce(
            (highest, item) =>
              Math.max(
                highest,
                Number(item.sort_order) || 0
              ),
            0
          ) + 1;

        await createCalendarCategory(householdId, {
          name: trimmedName,
          color_hex: categoryColor,
          sort_order: nextSortOrder,
        });

        setCategoryMessage("Category added.");
      }

      await refreshCategories();

      setEditingCategory(null);
      setCategoryName("");
      setCategoryColor(DEFAULT_CATEGORY_COLOR);
    } catch (saveError) {
      setCategoryError(categoryErrorMessage(saveError));
    } finally {
      setCategoriesSaving(false);
    }
  }

  async function handleCategoryDrop(
    targetCategoryId,
    sourceCategoryId = draggedCategoryId
  ) {
    if (
      !sourceCategoryId ||
      sourceCategoryId === targetCategoryId ||
      categoriesSaving
    ) {
      setDraggedCategoryId(null);
      return;
    }

    const reordered = [...categories];
    const fromIndex = reordered.findIndex(
      (category) => category.id === sourceCategoryId
    );
    const toIndex = reordered.findIndex(
      (category) => category.id === targetCategoryId
    );

    if (fromIndex < 0 || toIndex < 0) {
      setDraggedCategoryId(null);
      return;
    }

    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);

    setCategories(reordered);
    setDraggedCategoryId(null);
    setCategoriesSaving(true);
    setCategoryError("");
    setCategoryMessage("");

    try {
      await updateCalendarCategoryOrder(
        householdId,
        reordered.map((category) => category.id)
      );
      setCategoryMessage("Category order saved.");
      await refreshCategories();
    } catch (orderError) {
      setCategoryError(categoryErrorMessage(orderError));
      await refreshCategories();
    } finally {
      setCategoriesSaving(false);
    }
  }

  async function handleDeleteCategory(category) {
    if (isProtectedCategory(category)) return;

    const confirmed = window.confirm(
      `Delete the “${category.name}” category? This cannot be undone.`
    );

    if (!confirmed) return;

    setCategoriesSaving(true);
    setCategoryError("");
    setCategoryMessage("");

    try {
      await deleteCalendarCategory(
        category.id,
        householdId
      );

      await refreshCategories();

      if (editingCategory?.id === category.id) {
        startNewCategory();
      }

      setCategoryMessage("Category deleted.");
    } catch (deleteError) {
      setCategoryError(categoryErrorMessage(deleteError));
    } finally {
      setCategoriesSaving(false);
    }
  }

  if (showFamilyMembers) {
    return (
      <FamilyMembersPage
        householdId={householdId}
        onBack={() => setShowFamilyMembers(false)}
      />
    );
  }

  return (
    <section className="placeholder-page">
      <div className="placeholder-icon">⚙</div>
      <div className="eyebrow">FAMILY HUB</div>
      <h1 className="hub-page-title">Settings</h1>
      <p>
        Manage your household information and family preferences.
      </p>

      <div className="settings-section">
        <h2>Family</h2>
        <p>
          Manage family members, birthdays and profile information.
        </p>

        <button
          className="primary-button"
          type="button"
          onClick={() => setShowFamilyMembers(true)}
        >
          Manage Family Members →
        </button>
      </div>

      <div className="settings-section">
        <h2>Family Tasks &amp; Chores</h2>
        <p>
          Manage the reusable chore names available when adding a household chore.
          You can still enter a custom chore whenever you need one.
        </p>
        <button
          className="primary-button"
          type="button"
          onClick={openReusableChores}
          disabled={!householdId}
        >
          Manage Reusable Chores →
        </button>
      </div>

      <div className="settings-section">
        <h2>Family Calendar</h2>
        <p>
          Manage the event categories used throughout your family
          calendar. These categories belong to your household and
          can have their own colours.
        </p>

        <button
          className="primary-button"
          type="button"
          onClick={openCategoryManager}
          disabled={!householdId}
        >
          Manage Event Categories →
        </button>
      </div>

      <div className="settings-section">
        <h2>Family Kitchen</h2>
        <p>
          Manage the weekly meal themes used by your Family Kitchen
          calendar and its Quick Fill feature.
        </p>

        {themeMessage && (
          <p className="settings-success-message">
            {themeMessage}
          </p>
        )}

        <button
          className="primary-button"
          type="button"
          onClick={openWeeklyThemes}
          disabled={loading}
        >
          {loading
            ? "Loading themes..."
            : "Manage Weekly Themes →"}
        </button>

        {error && (
          <p className="settings-error-message">
            Could not load weekly themes: {error}
          </p>
        )}
      </div>

      {showWeeklyThemes && (
        <div
          className="kitchen-calendar-backdrop"
          onClick={closeWeeklyThemes}
        >
          <section
            className="kitchen-calendar-editor kitchen-calendar-themes-editor"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-weekly-themes-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="kitchen-calendar-editor-header">
              <div>
                <h3 id="settings-weekly-themes-title">
                  Weekly Themes
                </h3>
                <p>
                  Set a theme for each weekday. Quick Fill uses
                  these themes to find matching saved meals in
                  your Kitchen.
                </p>
              </div>

              <button
                type="button"
                onClick={closeWeeklyThemes}
                aria-label="Close weekly themes"
              >
                ×
              </button>
            </div>

            {loading ? (
              <div className="kitchen-status">
                <div className="kitchen-spinner" />
                <p>Loading your weekly themes...</p>
              </div>
            ) : (
              <form onSubmit={handleSaveThemes}>
                {weekdays.map((weekday) => (
                  <div
                    className="kitchen-calendar-theme-field"
                    key={weekday}
                  >
                    <label htmlFor={`settings-theme-${weekday}`}>
                      {weekday}
                    </label>

                    <input
                      id={`settings-theme-${weekday}`}
                      type="text"
                      value={themeDrafts[weekday] ?? ""}
                      onChange={(event) =>
                        setThemeDrafts((previous) => ({
                          ...previous,
                          [weekday]: event.target.value,
                        }))
                      }
                      placeholder={`Theme for ${weekday}`}
                    />
                  </div>
                ))}

                {themeError && (
                  <div className="kitchen-calendar-error">
                    {themeError}
                  </div>
                )}

                <div className="kitchen-calendar-editor-actions">
                  <span />

                  <div>
                    <button
                      type="button"
                      className="kitchen-secondary-button"
                      onClick={closeWeeklyThemes}
                      disabled={saving}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="kitchen-add-meal-button"
                      disabled={saving}
                    >
                      {saving ? "Saving..." : "Save Themes"}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </section>
        </div>
      )}

      {showReusableChores && (
        <div className="reusable-chores-backdrop" onClick={() => !reusableChoresSaving && setShowReusableChores(false)}>
          <section
            className="reusable-chores-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reusable-chores-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="reusable-chores-header">
              <div>
                <span className="eyebrow">FAMILY TASKS &amp; CHORES</span>
                <h2 id="reusable-chores-title">Reusable Chores</h2>
                <p>Keep a handy list of common chores to choose from when adding a chore.</p>
              </div>
              <button type="button" className="calendar-category-close" onClick={() => setShowReusableChores(false)} aria-label="Close reusable chores">×</button>
            </header>

            {reusableChoreError && <div className="calendar-category-alert" role="alert">{reusableChoreError}</div>}
            {reusableChoreMessage && <div className="calendar-category-success" role="status">{reusableChoreMessage}</div>}

            <form className="reusable-chores-form" onSubmit={handleSaveReusableChore}>
              <div className="calendar-category-form-heading">
                <h3>{editingReusableChore ? "Edit Reusable Chore" : "Add a Reusable Chore"}</h3>
                {editingReusableChore && (
                  <button type="button" className="calendar-category-text-button" onClick={() => { setEditingReusableChore(null); setReusableChoreName(""); setReusableChoreError(""); }}>Cancel editing</button>
                )}
              </div>
              <label className="reusable-chores-name-field">
                <span>Chore name</span>
                <input
                  type="text"
                  value={reusableChoreName}
                  onChange={(event) => setReusableChoreName(event.target.value)}
                  placeholder="e.g. Make beds"
                  maxLength={80}
                  required
                  disabled={reusableChoresSaving}
                />
              </label>
              <div className="reusable-chores-form-actions">
                <button type="submit" className="kitchen-add-meal-button" disabled={reusableChoresSaving}>
                  {reusableChoresSaving ? "Saving..." : editingReusableChore ? "Save Changes" : "Add Chore"}
                </button>
              </div>
            </form>

            <div className="calendar-category-list-heading">
              <h3>Available Chores</h3>
              <span>{reusableChores.length} {reusableChores.length === 1 ? "chore" : "chores"}</span>
            </div>
            {reusableChoresLoading ? (
              <div className="calendar-category-empty">Loading reusable chores...</div>
            ) : reusableChores.length === 0 ? (
              <div className="calendar-category-empty">No reusable chores yet. Add your first one above.</div>
            ) : (
              <div className="calendar-category-list">
                {reusableChores.map((chore) => (
                  <div className="calendar-category-row" key={chore.id}>
                    <span className="reusable-chores-row-name">{chore.name}</span>
                    <button type="button" className="calendar-category-row-action" onClick={() => startEditingReusableChore(chore)} disabled={reusableChoresSaving}>Edit</button>
                    <button type="button" className="calendar-category-row-action is-delete" onClick={() => handleDeleteReusableChore(chore)} disabled={reusableChoresSaving}>Delete</button>
                  </div>
                ))}
              </div>
            )}

            <footer className="calendar-category-footer">
              <p>Removing a reusable name does not affect chores already added to your family's schedule.</p>
              <button type="button" className="kitchen-secondary-button" onClick={() => setShowReusableChores(false)} disabled={reusableChoresSaving}>Done</button>
            </footer>
          </section>
        </div>
      )}

      {showCategories && (
        <div
          className="calendar-category-backdrop"
          onClick={closeCategoryManager}
        >
          <section
            className="calendar-category-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-category-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="calendar-category-header">
              <div>
                <span className="eyebrow">FAMILY CALENDAR</span>
                <h2 id="calendar-category-title">
                  Event Categories
                </h2>
                <p>
                  Choose the names and colours used to organise
                  your family events.
                </p>
              </div>

              <button
                type="button"
                className="calendar-category-close"
                onClick={closeCategoryManager}
                aria-label="Close categories"
              >
                ×
              </button>
            </header>

            {categoryError && (
              <div className="calendar-category-alert" role="alert">
                {categoryError}
              </div>
            )}

            {categoryMessage && (
              <div
                className="calendar-category-success"
                role="status"
              >
                {categoryMessage}
              </div>
            )}

            <form
              className="calendar-category-form"
              onSubmit={handleSaveCategory}
            >
              <div className="calendar-category-form-heading">
                <h3>
                  {editingCategory
                    ? "Edit Category"
                    : "Add a Category"}
                </h3>

                {editingCategory && (
                  <button
                    type="button"
                    className="calendar-category-text-button"
                    onClick={startNewCategory}
                  >
                    Cancel editing
                  </button>
                )}
              </div>

              <div className="calendar-category-form-fields">
                <label className="calendar-category-name-field">
                  <span>Category name</span>
                  <input
                    type="text"
                    value={categoryName}
                    onChange={(event) =>
                      setCategoryName(event.target.value)
                    }
                    placeholder="e.g. Sports"
                    maxLength={40}
                    disabled={
                      Boolean(
                        editingCategory &&
                        isProtectedCategory(editingCategory)
                      ) || categoriesSaving
                    }
                    required
                  />
                </label>

                <label className="calendar-category-color-field">
                  <span>Colour</span>
                  <input
                    type="color"
                    value={categoryColor}
                    onChange={(event) =>
                      setCategoryColor(event.target.value)
                    }
                    aria-label="Category colour"
                    disabled={categoriesSaving}
                  />
                </label>

                <button
                  type="submit"
                  className="kitchen-add-meal-button"
                  disabled={categoriesSaving}
                >
                  {categoriesSaving
                    ? "Saving..."
                    : editingCategory
                      ? "Save Changes"
                      : "Add Category"}
                </button>
              </div>

              {editingCategory &&
                isProtectedCategory(editingCategory) && (
                  <p className="calendar-category-note">
                    This category name is protected because the calendar
                    uses it for automatically generated entries. Its
                    colour can still be changed.
                  </p>
                )}
            </form>

            <div className="calendar-category-list-heading">
              <h3>Your Categories</h3>
              <span>Drag categories to change their order · {categories.length} total</span>
            </div>

            {categoriesLoading ? (
              <div className="kitchen-status">
                <div className="kitchen-spinner" />
                <p>Loading categories...</p>
              </div>
            ) : categories.length === 0 ? (
              <p className="calendar-category-empty">
                No categories have been created yet.
              </p>
            ) : (
              <div className="calendar-category-list">
                {categories.map((category) => {
                  const protectedCategory = isProtectedCategory(category);
                  const selected =
                    editingCategory?.id === category.id;

                  return (
                    <div
                      className={`calendar-category-row${
                        selected ? " is-selected" : ""
                      }${
                        draggedCategoryId === category.id ? " is-dragging" : ""
                      }`}
                      key={category.id}
                      draggable={!categoriesSaving}
                      onDragStart={(event) => {
                        setDraggedCategoryId(category.id);
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", category.id);
                      }}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => {
                        event.preventDefault();
                        handleCategoryDrop(
                          category.id,
                          event.dataTransfer.getData("text/plain") || draggedCategoryId
                        );
                      }}
                      onDragEnd={() => setDraggedCategoryId(null)}
                    >
                      <span
                        className="calendar-category-drag-handle"
                        title="Drag to reorder"
                        aria-hidden="true"
                      >
                        ⋮⋮
                      </span>
                      <span
                        className="calendar-category-swatch"
                        style={{
                          backgroundColor: category.color_hex,
                        }}
                      />

                      <span className="calendar-category-row-name">
                        {category.name}
                      </span>

                      {protectedCategory && (
                        <span className="calendar-category-protected">
                          Protected
                        </span>
                      )}

                      <button
                        type="button"
                        className="calendar-category-row-action"
                        onClick={() =>
                          startEditingCategory(category)
                        }
                        disabled={categoriesSaving}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="calendar-category-row-action is-delete"
                        onClick={() =>
                          handleDeleteCategory(category)
                        }
                        disabled={protectedCategory || categoriesSaving}
                        title={
                          protectedCategory
                            ? "This protected category cannot be deleted"
                            : "Delete category"
                        }
                      >
                        Delete
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <footer className="calendar-category-footer">
              <p>
                Categories are shared by events in this household.
                A category in use cannot be deleted.
              </p>

              <button
                type="button"
                className="kitchen-secondary-button"
                onClick={closeCategoryManager}
              >
                Done
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}

export default SettingsPage;