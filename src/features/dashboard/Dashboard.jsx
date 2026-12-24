
import React from "react";
import {
  ChoresDashboardWidget,
  TasksDashboardWidget,
} from "../tasks/TaskDashboardWidgets";
import "./dashboard.css";
import UpcomingEventsWidget from "./UpcomingEventsWidget";
import FamilyKitchenWidget from "./FamilyKitchenWidget";
import ImportantEventCountdown from "./ImportantEventCountdown";

function Dashboard({
  today,
  navigateTo,
  householdId,
  onSelectKitchenMeal,
}) {
  return (
    <>
      <section className="welcome-section">
        <div>
          <div className="eyebrow">YOUR FAMILY, ONE PLACE</div>
          <h1>Welcome to the Family Hub</h1>
          <p className="welcome-description">
            A central place to organise family life, stay connected
            and make everyday routines a little easier.
          </p>
        </div>

        <div className="welcome-date-column">
          <div className="date-card">
            <span>TODAY</span>
            <strong>{today}</strong>
          </div>

          <ImportantEventCountdown
            householdId={householdId}
            navigateTo={navigateTo}
          />
        </div>
      </section>

      <section className="dashboard-section">
        <div className="widget-grid">
          <ChoresDashboardWidget
            householdId={householdId}
            navigateTo={navigateTo}
          />

          <UpcomingEventsWidget
            householdId={householdId}
            navigateTo={navigateTo}
          />

          <FamilyKitchenWidget
            householdId={householdId}
            navigateTo={navigateTo}
            onSelectMeal={onSelectKitchenMeal}
          />

          <TasksDashboardWidget
            householdId={householdId}
            navigateTo={navigateTo}
          />
        </div>
      </section>

      <section className="dashboard-bottom">
        <div className="coming-soon-card">
          <div className="coming-soon-icon">♥</div>

          <div>
            <span className="eyebrow">BUILT FOR FAMILY LIFE</span>
            <h2>Everything connected.</h2>
            <p>
              Tasks, calendars, meals and family organisation
              will come together in one shared space.
            </p>
          </div>
        </div>
      </section>

      <footer className="dashboard-footer">
        Vermeulen Family Hub
      </footer>
    </>
  );
}

export default Dashboard;
