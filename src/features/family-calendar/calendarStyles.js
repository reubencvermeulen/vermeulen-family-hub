export const calendarStyles = `.calendar-page { color:#34453a; }
.calendar-page-header { display:flex; justify-content:space-between; align-items:flex-end; gap:16px; margin-bottom:22px; flex-wrap:wrap; }
.calendar-page-header h1 { margin:5px 0 7px; font-family:Georgia,serif; font-size:clamp(30px,4vw,40px); font-weight:500; }
.calendar-page-header p { margin:0; color:#77847b; }
.calendar-toolbar { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.calendar-toolbar button,.calendar-view-button { border:1px solid #dce4dd; background:#fff; color:#405849; border-radius:9px; padding:9px 13px; cursor:pointer; font:inherit; }
.calendar-toolbar button:hover,.calendar-view-button:hover { background:#f0f5f1; }
.calendar-month-label { min-width:170px; text-align:center; font-weight:700; font-size:18px; }
.calendar-add-button { background:#355c4a!important; color:white!important; border-color:#355c4a!important; padding:11px 16px!important; }
.calendar-layout { display:grid; grid-template-columns:minmax(0,1fr) 300px; gap:18px; align-items:start; }
.calendar-panel,.calendar-side-panel { background:white; border:1px solid #e5ebe6; border-radius:15px; padding:16px; box-shadow:0 3px 14px rgba(35,65,45,.04); }
.calendar-weekdays,.calendar-grid { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:5px; }
.calendar-weekday { text-align:center; color:#849087; font-size:12px; font-weight:700; padding:8px 2px; }
.calendar-day { min-height:108px; border:1px solid #edf0ed; border-radius:9px; background:#fff; padding:7px; text-align:left; cursor:pointer; min-width:0; color:#34453a; }
.calendar-day:hover { background:#f7faf7; border-color:#c9d8cc; }
.calendar-day.outside { background:#fafbfa; color:#b2bbb4; }
.calendar-day.selected { border:2px solid #6e987b; background:#f2f7f2; padding:6px; }
.calendar-day.today .calendar-day-number { background:#355c4a; color:white; border-radius:50%; }
.calendar-day-number { display:inline-flex; width:25px; height:25px; align-items:center; justify-content:center; font-size:13px; margin-bottom:5px; }
.calendar-event-chip { display:block; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; border-radius:4px; padding:3px 5px; margin-top:3px; font-size:11px; line-height:1.25; }
.calendar-event-chip.birthday { font-weight:700; }
.calendar-more { color:#718078; font-size:10px; margin-top:3px; }
.calendar-side-panel h2 { font-size:18px; margin:0 0 5px; }
.calendar-selected-date { color:#7b887e; font-size:13px; margin-bottom:14px; }
.calendar-event-row { display:flex; gap:9px; padding:11px 0; border-bottom:1px solid #edf0ed; cursor:pointer; }
.calendar-event-row:last-child { border-bottom:0; }
.calendar-event-dot { width:4px; border-radius:5px; flex-shrink:0; }
.calendar-event-row strong { display:block; font-size:13px; }
.calendar-event-row small { color:#7b887e; display:block; margin-top:3px; }
.calendar-empty { color:#8a968d; font-size:13px; padding:15px 0; }
.calendar-error { color:#a33d3d; background:#fff2f1; border-radius:8px; padding:10px 12px; margin:12px 0; font-size:13px; }
.calendar-modal-backdrop { position:fixed; inset:0; z-index:1000; background:rgba(20,35,26,.42); display:flex; align-items:center; justify-content:center; padding:18px; }
.calendar-modal { background:#fff; border-radius:16px; width:min(600px,100%); max-height:90vh; overflow:auto; padding:22px; box-shadow:0 15px 50px rgba(0,0,0,.18); }
.calendar-modal h2 { font-family:Georgia,serif; font-weight:500; font-size:27px; margin:0 0 18px; }
.calendar-form-grid { display:grid; grid-template-columns:1fr 1fr; gap:13px; }
.calendar-field { display:flex; flex-direction:column; gap:6px; min-width:0; }
.calendar-field.full { grid-column:1/-1; }
.calendar-field label { font-size:13px; font-weight:600; color:#526357; }
.calendar-field input,.calendar-field select,.calendar-field textarea { width:100%; border:1px solid #dce4dd; border-radius:8px; padding:10px; font:inherit; color:#34453a; background:white; }
.calendar-field textarea { min-height:75px; resize:vertical; }
.calendar-checkline { display:flex; align-items:center; gap:8px; font-size:13px; color:#536257; }
.calendar-participants { display:flex; flex-wrap:wrap; gap:8px; }
.calendar-person { display:flex; align-items:center; gap:6px; border:1px solid #dce4dd; border-radius:20px; padding:6px 10px; background:white; cursor:pointer; color:#405849; }
.calendar-person.selected { background:#eaf2eb; border-color:#6e987b; }
.calendar-person-avatar { font-size:18px; }
.calendar-modal-actions { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:20px; flex-wrap:wrap; }
.calendar-modal-actions-right { display:flex; gap:8px; margin-left:auto; }
.calendar-modal-actions button { border-radius:8px; border:1px solid #dce4dd; padding:9px 13px; background:white; cursor:pointer; color:#405849; font:inherit; }
.calendar-modal-actions .save { background:#355c4a; border-color:#355c4a; color:white; }
.calendar-modal-actions .delete { color:#a33d3d; border-color:#efcecb; }
.calendar-birthday-list { margin-top:20px; padding-top:16px; border-top:1px solid #edf0ed; }
.calendar-birthday-item { display:flex; align-items:center; gap:9px; padding:8px 0; }
.calendar-birthday-avatar { width:34px; height:34px; flex:0 0 34px; display:flex; align-items:center; justify-content:center; font-size:22px; border-radius:50%; background:#f3f6f2; }
.calendar-birthday-avatar.manual { background:#eaf1eb; color:#355c4a; font-size:15px; font-weight:700; }
.calendar-birthday-item strong { display:block; font-size:13px; }
.calendar-birthday-item small { display:block; color:#7b887e; margin-top:2px; }
.calendar-series-note { background:#f3f7f3; border-radius:8px; padding:10px 12px; color:#617266; font-size:12px; line-height:1.5; }
@media(max-width:900px) { .calendar-layout { grid-template-columns:1fr; } .calendar-side-panel { order:2; } .calendar-day { min-height:82px; padding:5px; } .calendar-day.selected { padding:4px; } }
@media(max-width:560px) { .calendar-page-header { align-items:stretch; } .calendar-toolbar { width:100%; } .calendar-month-label { flex:1; min-width:120px; } .calendar-day { min-height:62px; padding:3px; } .calendar-day.selected { padding:2px; } .calendar-event-chip { font-size:9px; padding:2px 3px; } .calendar-weekday { font-size:10px; } .calendar-grid,.calendar-weekdays { gap:3px; } .calendar-panel { padding:8px; } .calendar-side-panel { padding:13px; } .calendar-form-grid { grid-template-columns:1fr; } .calendar-field.full { grid-column:auto; } }
`;
