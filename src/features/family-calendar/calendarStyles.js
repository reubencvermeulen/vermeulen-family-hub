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

.calendar-weekdays,
.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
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
  min-width: 0;
  min-height: 112px;
  padding: 8px;
  border: 1px solid #e5e9e2;
  border-radius: 9px;
  background: #fff;
  color: #344438;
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
  padding: 7px;
  border: 2px solid #548366;
  background: #f5f9f4;
}

.calendar-day-number {
  display: inline-flex;
  width: 25px;
  height: 25px;
  align-items: center;
  justify-content: center;
  margin-bottom: 5px;
  border-radius: 50%;
  font-size: 13px;
  font-weight: 650;
}

.calendar-day.today .calendar-day-number {
  background: #315d45;
  color: #fff;
}

.calendar-event-chip {
  display: block;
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
    gap: 3px;
  }

  .calendar-panel {
    padding: 8px;
  }

  .calendar-day {
    min-height: 62px;
    padding: 3px;
  }

  .calendar-day.selected {
    padding: 2px;
  }

  .calendar-day-number {
    width: 21px;
    height: 21px;
    font-size: 11px;
  }

  .calendar-event-chip {
    padding: 2px 3px;
    font-size: 8px;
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
`;
