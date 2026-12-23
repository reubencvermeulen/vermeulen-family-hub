import { useEffect, useRef, useState } from "react";
import { supabase } from "../../services/supabase/client";

function CalendarEventForm({
  categories,
  profiles,
  formData,
  setFormData,
  editingEvent,
  originalApproval,
  editScope,
  setEditScope,
  saving,
  error,
  onClose,
  onSubmit,
  onDelete,
}) {
  const modalRef = useRef(null);
  const savingRef = useRef(saving);
  const [originalImageUrl, setOriginalImageUrl] = useState("");

  savingRef.current = saving;

  useEffect(() => {
    let active = true;
    setOriginalImageUrl("");

    if (!originalApproval?.original_image_path) {
      return () => { active = false; };
    }

    supabase.storage
      .from("calendar-shares")
      .createSignedUrl(originalApproval.original_image_path, 60 * 60)
      .then(({ data, error: imageError }) => {
        if (active && !imageError) {
          setOriginalImageUrl(data?.signedUrl || "");
        }
        if (imageError) {
          console.warn("Could not load the shared calendar image:", imageError);
        }
      });

    return () => { active = false; };
  }, [originalApproval?.original_image_path]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const modal = modalRef.current;
    const firstInput = modal?.querySelector(
      'input:not([type="hidden"]), select, textarea, button'
    );

    firstInput?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        if (!savingRef.current) onClose();
        return;
      }

      if (event.key !== "Tab" || !modalRef.current) return;

      const focusable = Array.from(
        modalRef.current.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.offsetParent !== null);

      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [onClose]);

  function updateField(field, value) {
    setFormData((previous) => ({ ...previous, [field]: value }));
  }

  function toggleParticipant(profileId) {
    setFormData((previous) => ({
      ...previous,
      participant_ids: previous.participant_ids.includes(profileId)
        ? previous.participant_ids.filter((id) => id !== profileId)
        : [...previous.participant_ids, profileId],
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    await onSubmit();
  }

  function handleDelete() {
    const occurrenceOnly =
      editingEvent?._isOccurrence && editScope === "occurrence";
    const message = occurrenceOnly
      ? `Delete only this occurrence of "${editingEvent.title}"?`
      : `Delete "${editingEvent.title}"${
          editingEvent?._isOccurrence
            ? " and its entire recurring series"
            : ""
        }?`;

    if (window.confirm(message)) onDelete();
  }

  return (
    <div
      className="calendar-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div
        className="calendar-modal"
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="calendar-form-title"
      >
        <header className="calendar-modal-header">
          <div>
            <div className="calendar-modal-eyebrow">FAMILY CALENDAR</div>
            <h2 id="calendar-form-title">
              {editingEvent ? "Edit Event" : "Add an Event"}
            </h2>
            <p>
              {editingEvent
                ? "Update the details for this family event."
                : "Add something to your family's shared calendar."}
            </p>
          </div>
          <button
            type="button"
            className="calendar-modal-close"
            onClick={onClose}
            disabled={saving}
            aria-label="Close event form"
          >
            ×
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          {originalApproval && (
            <section className="calendar-original-shared-content">
              <div className="calendar-original-shared-heading">
                <strong>Original shared content</strong>
                <span>{originalApproval.source_type || "Shared item"}</span>
              </div>
              {originalApproval.original_subject && (
                <p><b>Subject:</b> {originalApproval.original_subject}</p>
              )}
              {originalApproval.original_sender && (
                <p><b>From:</b> {originalApproval.original_sender}</p>
              )}
              {originalApproval.original_content && (
                <blockquote>{originalApproval.original_content}</blockquote>
              )}
              {originalApproval.original_image_path && (
                <div className="calendar-original-image-preview">
                  {originalImageUrl ? (
                    <img src={originalImageUrl} alt="Original shared event image" />
                  ) : (
                    <p className="calendar-original-image-note">
                      Loading the original shared image...
                    </p>
                  )}
                </div>
              )}
              {!originalApproval.original_content && !originalApproval.original_subject && !originalApproval.original_sender && !originalApproval.original_image_path && (
                <p>No original message content was attached to this approval.</p>
              )}
            </section>
          )}
          {editingEvent?._isOccurrence && (
            <div className="calendar-field calendar-field-full calendar-edit-scope">
              <label htmlFor="calendar-edit-scope">Apply changes to</label>
              <select
                id="calendar-edit-scope"
                value={editScope}
                onChange={(event) => setEditScope(event.target.value)}
                disabled={saving}
              >
                <option value="occurrence">
                  Only this occurrence ({editingEvent._occurrenceDate})
                </option>
                <option value="series">The entire recurring series</option>
              </select>
            </div>
          )}

          <section className="calendar-form-section">
            <h3>Event details</h3>
            <div className="calendar-form-grid">
              <div className="calendar-field calendar-field-full">
                <label htmlFor="calendar-title">Event title</label>
                <input
                  id="calendar-title"
                  value={formData.title}
                  onChange={(event) => updateField("title", event.target.value)}
                  placeholder="e.g. Dentist appointment"
                  required
                  autoFocus
                  disabled={saving}
                />
              </div>

              <div className="calendar-field">
                <label htmlFor="calendar-category">Category</label>
                <select
                  id="calendar-category"
                  value={formData.category_id}
                  onChange={(event) => updateField("category_id", event.target.value)}
                  disabled={saving}
                >
                  <option value="">No category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="calendar-field">
                <label htmlFor="calendar-location">Location</label>
                <input
                  id="calendar-location"
                  value={formData.location}
                  onChange={(event) => updateField("location", event.target.value)}
                  placeholder="Optional"
                  disabled={saving}
                />
              </div>

              <div className="calendar-field calendar-field-full">
                <label
                  className={`calendar-important-toggle ${formData.is_important ? "is-selected" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(formData.is_important)}
                    onChange={(event) => updateField("is_important", event.target.checked)}
                    disabled={saving}
                  />
                  <span className="calendar-important-star" aria-hidden="true">★</span>
                  <span className="calendar-important-copy">
                    <strong>Important event</strong>
                    <small>Highlight this occasion for a future family countdown.</small>
                  </span>
                </label>
              </div>
            </div>
          </section>

          <section className="calendar-form-section">
            <h3>Date &amp; time</h3>
            <div className="calendar-form-grid">
              <div className="calendar-field">
                <label htmlFor="calendar-start-date">Start date</label>
                <input
                  id="calendar-start-date"
                  type="date"
                  value={formData.start_date}
                  onChange={(event) => {
                    const startDate = event.target.value;
                    setFormData((previous) => ({
                      ...previous,
                      start_date: startDate,
                      end_date: previous.end_date < startDate
                        ? startDate
                        : previous.end_date,
                    }));
                  }}
                  required
                  disabled={saving}
                />
              </div>

              <div className="calendar-field">
                <label htmlFor="calendar-end-date">End date</label>
                <input
                  id="calendar-end-date"
                  type="date"
                  min={formData.start_date}
                  value={formData.end_date}
                  onChange={(event) => updateField("end_date", event.target.value)}
                  required
                  disabled={saving}
                />
              </div>

              <div className="calendar-field calendar-field-full">
                <label className="calendar-checkline">
                  <input
                    type="checkbox"
                    checked={formData.is_all_day}
                    onChange={(event) => updateField("is_all_day", event.target.checked)}
                    disabled={saving}
                  />
                  <span>All-day event</span>
                </label>
              </div>

              {!formData.is_all_day && (
                <>
                  <div className="calendar-field">
                    <label htmlFor="calendar-start-time">Start time</label>
                    <input
                      id="calendar-start-time"
                      type="time"
                      value={formData.start_time}
                      onChange={(event) => updateField("start_time", event.target.value)}
                      disabled={saving}
                    />
                  </div>
                  <div className="calendar-field">
                    <label htmlFor="calendar-end-time">End time</label>
                    <input
                      id="calendar-end-time"
                      type="time"
                      value={formData.end_time}
                      onChange={(event) => updateField("end_time", event.target.value)}
                      disabled={saving}
                    />
                  </div>
                </>
              )}
            </div>
          </section>

          {(!editingEvent || editScope === "series") && (
            <section className="calendar-form-section">
              <h3>Repeating event</h3>
              <div className="calendar-form-grid">
                <div className="calendar-field calendar-field-full">
                  <label htmlFor="calendar-recurrence">Repeat</label>
                  <select
                    id="calendar-recurrence"
                    value={formData.recurrence_rule}
                    onChange={(event) => setFormData((previous) => ({
                      ...previous,
                      recurrence_rule: event.target.value,
                      recurrence_until: "",
                      recurrence_count: "",
                    }))}
                    disabled={saving}
                  >
                    <option value="">Does not repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="biweekly">Every 2 weeks</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>

                {formData.recurrence_rule && (
                  <>
                    <div className="calendar-field">
                      <label htmlFor="calendar-repeat-until">Repeat until (optional)</label>
                      <input
                        id="calendar-repeat-until"
                        type="date"
                        min={formData.start_date}
                        value={formData.recurrence_until}
                        onChange={(event) => setFormData((previous) => ({
                          ...previous,
                          recurrence_until: event.target.value,
                          recurrence_count: "",
                        }))}
                        disabled={saving}
                      />
                    </div>
                    <div className="calendar-field">
                      <label htmlFor="calendar-repeat-count">Number of occurrences (optional)</label>
                      <input
                        id="calendar-repeat-count"
                        type="number"
                        min="1"
                        step="1"
                        value={formData.recurrence_count}
                        onChange={(event) => setFormData((previous) => ({
                          ...previous,
                          recurrence_count: event.target.value,
                          recurrence_until: "",
                        }))}
                        placeholder="e.g. 10"
                        disabled={saving}
                      />
                    </div>
                    <div className="calendar-field calendar-field-full">
                      <div className="calendar-series-note">
                        Leave both limits blank to repeat indefinitely. You can later edit or delete one occurrence without changing the rest of the series.
                      </div>
                    </div>
                  </>
                )}
              </div>
            </section>
          )}

          <section className="calendar-form-section">
            <h3>Family &amp; notes</h3>
            <div className="calendar-field calendar-field-full">
              <label>Family members involved</label>
              <div className="calendar-participants">
                {profiles.map((profile) => {
                  const selected = formData.participant_ids.includes(profile.id);
                  return (
                    <button
                      type="button"
                      key={profile.id}
                      className={`calendar-person ${selected ? "selected" : ""}`}
                      onClick={() => toggleParticipant(profile.id)}
                      aria-pressed={selected}
                      disabled={saving}
                    >
                      <span className="calendar-person-avatar">{profile.avatar || "😊"}</span>
                      {profile.display_name}
                    </button>
                  );
                })}
              </div>
              <small className="calendar-field-help">
                Everyone in the household can see every event. These selections show who is involved.
              </small>
            </div>

            <div className="calendar-field calendar-field-full calendar-notes-field">
              <label htmlFor="calendar-notes">Notes</label>
              <textarea
                id="calendar-notes"
                value={formData.notes}
                onChange={(event) => updateField("notes", event.target.value)}
                placeholder="Optional details..."
                disabled={saving}
              />
            </div>
          </section>

          {error && <div className="calendar-error" role="alert">{error}</div>}

          <footer className="calendar-modal-actions">
            {editingEvent ? (
              <button
                type="button"
                className="calendar-delete-button"
                onClick={handleDelete}
                disabled={saving}
              >
                Delete {editingEvent._isOccurrence && editScope === "occurrence" ? "this occurrence" : "event"}
              </button>
            ) : <span />}

            <div className="calendar-modal-actions-right">
              <button type="button" className="calendar-cancel-button" onClick={onClose} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="calendar-save-button" disabled={saving}>
                {saving ? "Saving..." : originalApproval ? "Save & Approve" : "Save Event"}
              </button>
            </div>
          </footer>
        </form>
      </div>
    </div>
  );
}

export default CalendarEventForm;
