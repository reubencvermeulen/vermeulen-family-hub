export const calendarStyles = `
.calendar-page {
  color: #34453a;
}

.calendar-page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.calendar-page-header h1 {
  margin: 4px 0 5px;
  color: #34453a;
  font-family: Georgia, serif;
  font-size: 30px;
  font-weight: 500;
  letter-spacing: -0.5px;
}

.calendar-page-header p {
  margin: 0;
  color: #77847b;
  font-size: 13px;
}

.calendar-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 12px 14px;
  margin-bottom: 16px;
  background: #f7f8f5;
  border: 1px solid #e8ebe5;
  border-radius: 12px;
}

.calendar-month-navigation,
.calendar-toolbar-actions {
  display: flex;
  align-items: center;
  gap: 9px;
}

.calendar-month-navigation button,
.calendar-today-button,
.calendar-view-switch button {
  border: 1px solid #dfe5dd;
  border-radius: 8px;
  background: #fff;
  color: #405447;
  padding: 8px 12px;
  font: inherit;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.calendar-month-navigation button:hover,
.calendar-today-button:hover {
  background: #f0f5f1;
  border-color: #cbd8cc;
}

.calendar-month-navigation > button:first-child,
.calendar-month-navigation > button:nth-of-type(2) {
  font-size: 22px;
  line-height: 1;
}

.calendar-month-navigation .calendar-today-button {
  font-size: 13px;
  font-weight: 600;
}

.calendar-month-label {
  min-width: 155px;
  text-align: center;
  color: #304536;
  font-size: 18px;
  font-weight: 700;
}

.calendar-add-button {
  padding: 9px 15px;
  border: 1px solid #315d45;
  border-radius: 8px;
  background: #315d45;
  color: #fff;
  font: inherit;
  font-size: 13px;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s ease;
}

.calendar-add-button:hover {
  background: #254b36;
}

.calendar-view-switch {
  display: flex;
  gap: 3px;
  padding: 3px;
  background: #e9ede7;
  border-radius: 9px;
}

.calendar-view-switch button {
  padding: 7px 12px;
  border: 0;
  background: transparent;
  font-size: 13px;
}

.calendar-view-switch button.active {
  background: #fff;
  color: #315d45;
  box-shadow: 0 1px 3px rgba(25, 45, 30, 0.12);
}

.calendar-toolbar button:focus-visible,
.calendar-list-day:focus-visible,
.calendar-day:focus-visible,
.calendar-event-row:focus-visible {
  outline: 2px solid #789b7e;
  outline-offset: 2px;
}

.calendar-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 18px;
  align-items: start;
}

.calendar-panel,
.calendar-side-panel {
  min-width: 0;
  padding: 16px;
  background: #fff;
  border: 1px solid #e5ebe6;
  border-radius: 13px;
  box-shadow: 0 2px 10px rgba(35, 65, 45, 0.035);
}

/* The month grid sits directly on the app's existing page background. */
.calendar-month-panel {
  padding: 0;
  background: transparent;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.calendar-weekdays {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: var(--calendar-column-gap, 6px);
}

.calendar-grid {
  --calendar-column-gap: 6px;
  display: flex;
  flex-direction: column;
  gap: var(--calendar-column-gap);
}

.calendar-week-row {
  position: relative;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: var(--calendar-column-gap, 6px);
}

.calendar-week-event-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  grid-template-rows: minmax(0, 1fr);
  column-gap: var(--calendar-column-gap, 6px);
  pointer-events: none;
}

.calendar-multiday-bar {
  position: relative;
  grid-row: 1;
  align-self: start;
  min-width: 0;
  /* Align the bar with the first normal event chip. The per-day spacer
     moves single-day events below this bar when both occur on one date. */
  margin-top: calc(36px + var(--event-lane) * 22px);
  margin-left: 8px;
  margin-right: 8px;
  box-sizing: border-box;
  height: 19px;
  overflow: hidden;
  padding: 3px 5px;
  border-radius: 0;
  font-size: 10px;
  font-weight: 600;
  line-height: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.calendar-multiday-bar.starts-event {
  border-radius: 5px 0 0 5px;
}

.calendar-multiday-bar.ends-event {
  border-radius: 0 5px 5px 0;
}

/* A segment that both starts and ends in this week needs both rounded ends. */
.calendar-multiday-bar.starts-event.ends-event {
  border-radius: 5px;
}

.calendar-multiday-spacer {
  display: block;
  flex: 0 0 auto;
  height: calc(var(--multi-day-lane-count, 0) * 22px);
}

.calendar-weekday {
  padding: 9px 2px;
  color: #778078;
  font-size: 11px;
  font-weight: 700;
  text-align: center;
  text-transform: uppercase;
}

.calendar-day {
  width: 100%;
  min-width: 0;
  min-height: 112px;
  padding: 8px;
  border: 1px solid #e5e9e2;
  border-radius: 9px;
  background: #fff;
  color: #344438;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;
  text-align: left;
  font: inherit;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.calendar-day:hover {
  border-color: #9bb5a0;
  background: #fbfcfa;
}

.calendar-day.outside {
  background: #fafbf9;
  color: #aab4ac;
}

.calendar-day.selected {
  padding: 8px;
  border: 2px solid #548366;
  background: #fff;
}

.calendar-day-number {
  display: block;
  width: auto;
  height: auto;
  margin: 0 0 7px;
  border-radius: 0;
  font-size: 13px;
  font-weight: 650;
  line-height: 1.4;
}

.calendar-day.today .calendar-day-number {
  background: transparent;
  color: #344438;
}

.calendar-event-chip {
  display: block;
  align-self: stretch;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow: hidden;
  margin-top: 3px;
  padding: 3px 5px;
  border-radius: 4px;
  font-size: 10px;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.calendar-event-chip.birthday {
  font-weight: 700;
}

.calendar-more {
  margin-top: 4px;
  color: #718078;
  font-size: 10px;
}

.calendar-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.calendar-list-day {
  display: grid;
  grid-template-columns: 58px minmax(0, 1fr) 18px;
  align-items: center;
  gap: 13px;
  width: 100%;
  min-width: 0;
  padding: 11px 13px;
  border: 1px solid #e5e9e2;
  border-radius: 9px;
  background: #fff;
  color: #344438;
  text-align: left;
  font: inherit;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.calendar-list-day:hover {
  border-color: #9bb5a0;
  background: #fbfcfa;
}

.calendar-list-day.today {
  padding: 12px 14px;
  border: 2px solid #548366;
  background: #f5f9f4;
}

.calendar-list-day.selected {
  border-color: #548366;
  box-shadow: inset 0 0 0 1px #548366;
}

.calendar-list-date {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  color: #778078;
  font-size: 11px;
}

.calendar-list-date strong {
  color: #34453a;
  font-size: 19px;
  line-height: 1.2;
}

.calendar-list-content {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.calendar-list-event {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  min-width: 0;
  color: #405447;
  font-size: 12px;
  font-weight: 600;
}

.calendar-list-event > span:nth-child(2) {
  min-width: 0;
  overflow-wrap: anywhere;
}

.calendar-list-event-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 7px;
  border-radius: 50%;
}

.calendar-list-event small {
  color: #849087;
  font-size: 10px;
  font-weight: 400;
}

.calendar-list-empty {
  color: #929b93;
  font-size: 12px;
}

.calendar-list-arrow {
  color: #9aa69c;
  font-size: 20px;
  text-align: right;
}

.calendar-side-panel h2 {
  margin: 0 0 5px;
  color: #34453a;
  font-size: 17px;
}

.calendar-selected-date {
  margin-bottom: 14px;
  color: #7b887e;
  font-size: 12px;
}

.calendar-event-row {
  display: flex;
  gap: 9px;
  width: 100%;
  padding: 11px 0;
  border: 0;
  border-bottom: 1px solid #edf0ed;
  background: transparent;
  color: inherit;
  text-align: left;
  font: inherit;
  cursor: pointer;
}

.calendar-event-row:last-child {
  border-bottom: 0;
}

.calendar-event-dot {
  width: 4px;
  flex-shrink: 0;
  border-radius: 5px;
}

.calendar-event-row strong {
  display: block;
  color: #405447;
  font-size: 12px;
}

.calendar-event-row small {
  display: block;
  margin-top: 3px;
  color: #7b887e;
  font-size: 11px;
}

.calendar-empty {
  padding: 15px 0;
  color: #8a968d;
  font-size: 12px;
  line-height: 1.5;
}

.calendar-error {
  margin: 12px 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: #fff2f1;
  color: #a33d3d;
  font-size: 13px;
}

.calendar-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(20, 35, 26, 0.42);
}

.calendar-modal {
  width: min(600px, 100%);
  max-height: 90vh;
  padding: 22px;
  overflow: auto;
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 15px 50px rgba(0, 0, 0, 0.18);
}

.calendar-modal h2 {
  margin: 0 0 18px;
  font-family: Georgia, serif;
  font-size: 25px;
  font-weight: 500;
}

.calendar-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 13px;
}

.calendar-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.calendar-field.full {
  grid-column: 1 / -1;
}

.calendar-field label {
  color: #526357;
  font-size: 13px;
  font-weight: 600;
}

.calendar-field input,
.calendar-field select,
.calendar-field textarea {
  width: 100%;
  padding: 10px;
  border: 1px solid #dce4dd;
  border-radius: 8px;
  background: #fff;
  color: #34453a;
  font: inherit;
  box-sizing: border-box;
}

.calendar-field textarea {
  min-height: 75px;
  resize: vertical;
}

.calendar-checkline {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #536257;
  font-size: 13px;
}

.calendar-participants {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.calendar-person {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid #dce4dd;
  border-radius: 20px;
  background: #fff;
  color: #405849;
  cursor: pointer;
}

.calendar-person.selected {
  border-color: #6e987b;
  background: #eaf2eb;
}

.calendar-person-avatar {
  font-size: 18px;
}

.calendar-modal-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 20px;
}

.calendar-modal-actions-right {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.calendar-modal-actions button {
  padding: 9px 13px;
  border: 1px solid #dce4dd;
  border-radius: 8px;
  background: #fff;
  color: #405849;
  font: inherit;
  cursor: pointer;
}

.calendar-modal-actions .save {
  border-color: #315d45;
  background: #315d45;
  color: #fff;
}

.calendar-modal-actions .delete {
  border-color: #efcecb;
  color: #a33d3d;
}

.calendar-add-to-day-button {
  width: 100%;
  margin-top: 13px;
  padding: 10px 15px;
  border: 1px solid #d8dfd9;
  border-radius: 8px;
  background: #fff;
  color: #34453a;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.calendar-add-to-day-button:hover {
  background: #f1f5f1;
}

.calendar-birthday-list {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #edf0ed;
}

.calendar-birthday-item {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 0;
}

.calendar-birthday-avatar {
  display: flex;
  flex: 0 0 34px;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: #f3f6f2;
  font-size: 22px;
}

.calendar-birthday-avatar.manual {
  background: #eaf1eb;
  color: #355c4a;
  font-size: 15px;
  font-weight: 700;
}

.calendar-birthday-item strong {
  display: block;
  color: #405447;
  font-size: 12px;
}

.calendar-birthday-item small {
  display: block;
  margin-top: 2px;
  color: #7b887e;
  font-size: 11px;
}

.calendar-series-note {
  padding: 10px 12px;
  border-radius: 8px;
  background: #f3f7f3;
  color: #617266;
  font-size: 12px;
  line-height: 1.5;
}

@media (max-width: 900px) {
  .calendar-layout {
    grid-template-columns: 1fr;
  }

  .calendar-side-panel {
    order: 2;
  }

  .calendar-day {
    min-height: 82px;
    padding: 5px;
  }

  .calendar-day.selected {
    padding: 4px;
  }

  .calendar-multiday-bar {
    margin-top: calc(33px + var(--event-lane) * 22px);
    margin-left: 5px;
    margin-right: 5px;
  }
}

@media (max-width: 650px) {
  .calendar-page-header h1 {
    font-size: 27px;
  }

  .calendar-toolbar {
    align-items: stretch;
    gap: 10px;
    padding: 10px;
  }

  .calendar-month-navigation,
  .calendar-toolbar-actions {
    justify-content: space-between;
    width: 100%;
  }

  .calendar-month-navigation {
    gap: 6px;
  }

  .calendar-month-label {
    min-width: 0;
    flex: 1;
    font-size: 15px;
  }

  .calendar-toolbar-actions {
    gap: 8px;
  }

  .calendar-add-button {
    flex: 1;
  }

  .calendar-view-switch button {
    padding: 7px 10px;
  }

  .calendar-grid,
  .calendar-weekdays {
    --calendar-column-gap: 3px;
    gap: 3px;
  }

  .calendar-panel {
    padding: 8px;
  }

  .calendar-month-panel {
    padding: 0;
  }

  .calendar-day {
    min-height: 62px;
    padding: 3px;
  }

  .calendar-day.selected {
    padding: 2px;
  }

  .calendar-day-number {
    width: auto;
    height: auto;
    font-size: 11px;
  }

  .calendar-event-chip {
    padding: 2px 3px;
    font-size: 8px;
  }

  .calendar-multiday-bar {
    margin-top: calc(28px + var(--event-lane) * 22px);
    margin-left: 3px;
    margin-right: 3px;
    height: 15px;
    padding: 2px 3px;
    line-height: 10px;
  }

  .calendar-weekday {
    font-size: 9px;
  }

  .calendar-list-day {
    grid-template-columns: 43px minmax(0, 1fr) 14px;
    gap: 8px;
    padding: 10px;
  }

  .calendar-list-event {
    gap: 5px;
  }

  .calendar-side-panel {
    padding: 13px;
  }

  .calendar-form-grid {
    grid-template-columns: 1fr;
  }

  .calendar-field.full {
    grid-column: auto;
  }
}


/* Phase 2: align event cards and the event editor with Family Kitchen. */
.calendar-event-row {
  display: grid;
  grid-template-columns: 4px minmax(0, 1fr) auto;
  align-items: start;
  gap: 11px;
  width: 100%;
  margin: 0 0 8px;
  padding: 12px 12px;
  border: 1px solid #e5eae3;
  border-radius: 10px;
  background: #fff;
  color: inherit;
  text-align: left;
  font: inherit;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}

.calendar-event-row:hover {
  border-color: #cbd9ca;
  background: #fbfcfa;
  box-shadow: 0 2px 7px rgba(35, 65, 45, 0.045);
}

.calendar-event-row:focus-visible {
  outline: 2px solid #789b7e;
  outline-offset: 2px;
}

.calendar-event-row > .calendar-event-dot {
  width: 4px;
  min-height: 34px;
  height: 100%;
  margin-top: 2px;
  border-radius: 5px;
}

.calendar-event-row-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 3px;
}

.calendar-event-row-heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}

.calendar-event-row strong {
  display: inline;
  color: #405447;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.35;
}

.calendar-event-row-meta {
  display: block;
  color: #7b887e;
  font-size: 11px;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.calendar-event-recurring {
  color: #8b958c;
  font-style: italic;
}

.calendar-event-row-arrow {
  align-self: center;
  color: #9aa69c;
  font-size: 21px;
  line-height: 1;
}

.calendar-event-row[aria-label$="birthday"] {
  cursor: default;
}

.calendar-important-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 7px;
  border: 1px solid #eadfc2;
  border-radius: 20px;
  background: #fbf7eb;
  color: #8a6a2e;
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
}

.calendar-important-inline {
  color: #a17b35;
  font-size: 12px;
}

.calendar-list-event-title {
  min-width: 0;
  overflow-wrap: anywhere;
}

/* Kitchen-style pop-out editor */
.calendar-modal-backdrop {
  padding: 20px;
  background: rgba(24, 35, 27, 0.48);
  backdrop-filter: blur(2px);
}

.calendar-modal {
  width: min(100%, 600px);
  max-height: min(90vh, 850px);
  padding: 23px;
  overflow-y: auto;
  border: 1px solid #edf0eb;
  border-radius: 15px;
  background: #fff;
  box-shadow: 0 18px 55px rgba(20, 35, 24, 0.22);
}

.calendar-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 20px;
}

.calendar-modal-eyebrow {
  margin-bottom: 5px;
  color: #829084;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 1px;
}

.calendar-modal-header h2 {
  margin: 0 0 5px;
  color: #304536;
  font-family: Georgia, serif;
  font-size: 23px;
  font-weight: 500;
}

.calendar-modal-header p {
  margin: 0;
  color: #778078;
  font-size: 13px;
  line-height: 1.45;
}

.calendar-modal-close {
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 8px;
  background: #f0f3ef;
  color: #45564a;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
}

.calendar-modal-close:hover {
  background: #e7ede6;
}

.calendar-form-section {
  margin-bottom: 19px;
  padding-bottom: 18px;
  border-bottom: 1px solid #edf0eb;
}

.calendar-form-section:last-of-type {
  margin-bottom: 0;
}

.calendar-form-section > h3 {
  margin: 0 0 13px;
  color: #34453a;
  font-family: Georgia, serif;
  font-size: 17px;
  font-weight: 500;
}

.calendar-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px 14px;
}

.calendar-field {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.calendar-field.full,
.calendar-field.calendar-field-full {
  grid-column: 1 / -1;
}

.calendar-field > label:not(.calendar-checkline):not(.calendar-important-toggle) {
  color: #405447;
  font-size: 13px;
  font-weight: 700;
}

.calendar-field input:not([type="checkbox"]):not([type="radio"]),
.calendar-field select,
.calendar-field textarea {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: 10px 11px;
  border: 1px solid #dce3db;
  border-radius: 8px;
  background: #fff;
  color: #344438;
  font: inherit;
  font-size: 14px;
}

.calendar-field input:focus,
.calendar-field select:focus,
.calendar-field textarea:focus {
  outline: none;
  border-color: #718d76;
  box-shadow: 0 0 0 3px rgba(113, 141, 118, 0.12);
}

.calendar-field textarea {
  min-height: 78px;
  resize: vertical;
  line-height: 1.55;
}

.calendar-checkline {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  align-self: flex-start;
  gap: 9px;
  width: fit-content;
  padding: 9px 12px;
  border: 1px solid #dce5dc;
  border-radius: 8px;
  background: #f8faf7;
  color: #405447;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.calendar-checkline input,
.calendar-important-toggle input {
  width: 16px !important;
  height: 16px;
  flex: 0 0 16px;
  margin: 0;
  accent-color: #627d68;
}

.calendar-important-toggle {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  box-sizing: border-box;
  padding: 11px 13px;
  border: 1px solid #e2e8df;
  border-radius: 9px;
  background: #f8faf7;
  color: #405447;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.calendar-important-toggle:hover,
.calendar-important-toggle.is-selected {
  border-color: #d9c99f;
  background: #fbf8ef;
}

.calendar-important-star {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 29px;
  height: 29px;
  flex: 0 0 29px;
  border-radius: 8px;
  background: #edf1eb;
  color: #899589;
  font-size: 16px;
}

.calendar-important-toggle.is-selected .calendar-important-star {
  background: #f1e8cf;
  color: #a17b35;
}

.calendar-important-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.calendar-important-copy strong {
  color: #405447;
  font-size: 13px;
}

.calendar-important-copy small,
.calendar-field-help {
  color: #78857b;
  font-size: 11px;
  font-weight: 400;
  line-height: 1.45;
}

.calendar-field-help {
  display: block;
  margin-top: 2px;
}

.calendar-participants {
  gap: 8px;
}

.calendar-person {
  padding: 7px 11px;
  border-color: #dce5dc;
  background: #fff;
  color: #405849;
  font-size: 12px;
}

.calendar-person.selected {
  border-color: #8eaa91;
  background: #edf3ec;
}

.calendar-series-note {
  padding: 10px 12px;
  border: 1px solid #e3eae1;
  border-radius: 8px;
  background: #f3f7f3;
  color: #617266;
  font-size: 12px;
  line-height: 1.5;
}

.calendar-modal-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 15px;
  border-top: 1px solid #edf0eb;
}

.calendar-modal-actions-right {
  display: flex;
  gap: 9px;
  margin-left: auto;
}

.calendar-modal-actions button {
  min-height: 39px;
  padding: 10px 16px;
  border: 1px solid #dce3db;
  border-radius: 8px;
  background: #fff;
  color: #405849;
  font: inherit;
  font-size: 13px;
  font-weight: 650;
  cursor: pointer;
}

.calendar-modal-actions button:disabled,
.calendar-modal-close:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.calendar-modal-actions .calendar-save-button {
  border-color: #526b57;
  background: #526b57;
  color: #fff;
}

.calendar-modal-actions .calendar-save-button:hover:not(:disabled) {
  background: #3e5544;
}

.calendar-modal-actions .calendar-delete-button {
  border-color: #e8c9c4;
  background: #fff;
  color: #a34c43;
}

.calendar-modal-actions .calendar-delete-button:hover:not(:disabled) {
  background: #fff1ef;
}

.calendar-modal-actions .calendar-cancel-button:hover:not(:disabled) {
  background: #f5f7f4;
}

.calendar-edit-scope {
  margin-bottom: 17px;
  padding: 12px;
  border: 1px solid #e3eae1;
  border-radius: 9px;
  background: #f8faf7;
}

@media (max-width: 650px) {
  .calendar-modal-backdrop {
    align-items: flex-end;
    padding: 8px;
  }

  .calendar-modal {
    width: 100%;
    max-height: 94vh;
    padding: 18px 16px;
    border-radius: 15px 15px 10px 10px;
  }

  .calendar-form-grid {
    grid-template-columns: 1fr;
  }

  .calendar-field.full,
  .calendar-field.calendar-field-full {
    grid-column: auto;
  }

  .calendar-modal-actions-right {
    width: 100%;
  }

  .calendar-modal-actions-right button {
    flex: 1;
  }
}

.calendar-original-shared-content {
  padding: 13px 14px;
  margin: 0 0 16px;
  border: 1px solid #dfe8df;
  border-left: 3px solid #78977e;
  border-radius: 9px;
  background: #f7f9f6;
  color: #536357;
  font-size: 12px;
  line-height: 1.5;
}
.calendar-original-shared-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
  color: #3d5945;
}
.calendar-original-shared-heading span {
  color: #879188;
  font-size: 10px;
  text-transform: capitalize;
}
.calendar-original-shared-content p { margin: 5px 0; }
.calendar-original-shared-content blockquote {
  margin: 9px 0 0;
  padding: 9px 11px;
  border-left: 2px solid #c6d5c7;
  background: #fff;
  white-space: pre-wrap;
}
.calendar-original-image-note { color: #78847b; font-style: italic; }


`;
