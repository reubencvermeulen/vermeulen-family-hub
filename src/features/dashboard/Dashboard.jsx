import React from "react";
import { TaskDashboardWidget } from "../tasks/TasksChores";
import "./dashboard.css";

function Dashboard({ today, navigateTo, householdId }) {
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
        <div className="date-card">
          <span>TODAY</span>
          <strong>{today}</strong>
        </div>
      </section>

      <section className="dashboard-section">
        <div className="section-heading">
          <div>
            <h2>Our Family Today</h2>
            <p>A quick look at what's happening in your family.</p>
          </div>
        </div>
        <div className="widget-grid">
          <TaskDashboardWidget
            householdId={householdId}
            navigateTo={navigateTo}
          />

          <button className="dashboard-widget" onClick={() => navigateTo("calendar")}>
            <div className="widget-top">
              <div className="module-icon">▦</div>
              <span className="widget-link">View calendar →</span>
            </div>
            <div className="widget-title">Upcoming Events</div>
            <p>Family appointments, activities and important dates.</p>
            <div className="widget-status">Family Calendar</div>
          </button>

          <button className="dashboard-widget" onClick={() => navigateTo("kitchen")}>
            <div className="widget-top">
              <div className="module-icon">♨</div>
              <span className="widget-link">View meals →</span>
            </div>
            <div className="widget-title">This Week's Meals</div>
            <p>Your family's meal plan and what's coming up in the kitchen.</p>
            <div className="widget-status">Family Kitchen</div>
          </button>

          <button className="dashboard-widget" onClick={() => navigateTo("tasks")}>
            <div className="widget-top">
              <div className="module-icon">✦</div>
              <span className="widget-link">View reminders →</span>
            </div>
            <div className="widget-title">Family Reminders</div>
            <p>Helpful reminders and things your family needs to remember.</p>
            <div className="widget-status">Tasks & Chores</div>
          </button>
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
      <footer className="dashboard-footer">Vermeulen Family Hub</footer>
    </>
  );
}


export default Dashboard;
