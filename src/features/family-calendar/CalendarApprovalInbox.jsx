import "./calendarApprovalStyles.css";

function approvalLabel(item) {
  if (item.source_type === "email") return "Email";
  if (item.source_type === "photo") return "Photo";
  if (item.source_type === "message") return "Message";
  return "Manually added";
}

function CalendarApprovalInbox({ approvals, onClose, onOpenApproval }) {
  const pending = approvals.filter((item) => item.status === "pending");
  const approved = approvals.filter((item) => item.status === "approved");

  function renderItem(item, isApproved = false) {
    const proposed = item.proposed_event || {};
    return (
      <button
        type="button"
        key={item.id}
        className={`calendar-approval-item ${isApproved ? "is-approved" : ""}`}
        onClick={() => !isApproved && onOpenApproval(item)}
        disabled={isApproved}
      >
        <span className="calendar-approval-check" aria-hidden="true">
          {isApproved ? "✓" : ""}
        </span>
        <span className="calendar-approval-item-main">
          <strong>{proposed.title || item.original_subject || "Untitled event"}</strong>
          <small>
            {proposed.start_date || "Date not set"} · {approvalLabel(item)}
            {item.original_sender ? ` · ${item.original_sender}` : ""}
          </small>
        </span>
        {!isApproved && <span className="calendar-approval-open">Review ›</span>}
      </button>
    );
  }

  return (
    <div className="calendar-approval-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="calendar-approval-dialog" role="dialog" aria-modal="true" aria-labelledby="calendar-approval-title">
        <header className="calendar-approval-header">
          <div>
            <div className="calendar-approval-eyebrow">FAMILY CALENDAR</div>
            <h2 id="calendar-approval-title">Event Approvals</h2>
            <p>Review suggested events before adding them to your calendar.</p>
          </div>
          <button type="button" className="calendar-approval-close" onClick={onClose} aria-label="Close approvals">×</button>
        </header>

        <section className="calendar-approval-section">
          <div className="calendar-approval-section-heading">
            <h3>Pending Approvals</h3>
            <span>{pending.length}</span>
          </div>
          {pending.length ? (
            <div className="calendar-approval-list">
              {pending.map((item) => renderItem(item))}
            </div>
          ) : (
            <div className="calendar-approval-empty">There are no pending event approvals.</div>
          )}
        </section>

        <section className="calendar-approval-section calendar-approval-approved-section">
          <div className="calendar-approval-section-heading">
            <h3>Already Approved</h3>
            <span>{approved.length}</span>
          </div>
          {approved.length ? (
            <div className="calendar-approval-list">
              {approved.map((item) => renderItem(item, true))}
            </div>
          ) : (
            <div className="calendar-approval-empty">Approved events will appear here.</div>
          )}
        </section>

        <footer className="calendar-approval-footer">
          <button type="button" onClick={onClose}>Done</button>
        </footer>
      </section>
    </div>
  );
}

export default CalendarApprovalInbox;
