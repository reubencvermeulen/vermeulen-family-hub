
import React from "react";

export default function Sidebar({
  navigation,
  activePage,
  navigateTo,
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
  displayName,
  onSignOut,
}) {
  return (
    <>
      {mobileOpen && (
        <button
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={onCloseMobile}
        />
      )}

      <aside className={`sidebar ${mobileOpen ? "sidebar-mobile-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">V</div>

          <div className="brand-text">
            <strong>Vermeulen</strong>
            <span>Family Hub</span>
          </div>

          <button
  className="sidebar-toggle"
  onClick={() => {
    if (mobileOpen) {
      onCloseMobile();
    } else {
      onToggleCollapsed();
    }
  }}
  aria-label={
    mobileOpen
      ? "Close sidebar"
      : collapsed
        ? "Expand sidebar"
        : "Collapse sidebar"
  }
  title={
    mobileOpen
      ? "Close sidebar"
      : collapsed
        ? "Expand sidebar"
        : "Collapse sidebar"
            }
              >
            {mobileOpen ? "«" : collapsed ? "»" : "«"}
          </button>
        </div>

        <div className="sidebar-label">FAMILY</div>

        <nav className="main-nav">
          {navigation.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${
                activePage === item.id ? "nav-item-active" : ""
              }`}
              onClick={() => navigateTo(item.id)}
              title={collapsed ? item.label : undefined}
              aria-label={item.label}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-account">
            <div className="profile-avatar">V</div>

            <div className="sidebar-account-details">
              <strong>{displayName || "Family member"}</strong>
              <span>Signed in</span>
            </div>
          </div>

          <button
            type="button"
            className="sidebar-sign-out"
            onClick={onSignOut}
            aria-label="Sign out"
            title="Sign out"
          >
            <span className="sidebar-sign-out-label">Sign out</span>
            <span className="sidebar-sign-out-icon">↗</span>
          </button>
        </div>
      </aside>
    </>
  );
}
