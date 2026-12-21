
import { useState } from "react";
import FamilyMembersPage from "../family-members/FamilyMembersPage";
import useKitchenCalendar from "../kitchen/hooks/useKitchenCalendar";

function SettingsPage({ householdId }) {
  const [showFamilyMembers, setShowFamilyMembers] = useState(false);
  const [showWeeklyThemes, setShowWeeklyThemes] = useState(false);
  const [themeDrafts, setThemeDrafts] = useState({});
  const [themeError, setThemeError] = useState("");
  const [themeMessage, setThemeMessage] = useState("");

  const calendar = useKitchenCalendar(householdId);

  const {
    weeklyThemes,
    weekdays,
    loading,
    error,
    saving,
    saveWeeklyTheme,
  } = calendar;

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
      <h1>Settings</h1>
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
          {loading ? "Loading themes..." : "Manage Weekly Themes →"}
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
                  Set a theme for each weekday. Quick Fill uses these
                  themes to find matching saved meals in your Kitchen.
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
    </section>
  );
}

export default SettingsPage;
