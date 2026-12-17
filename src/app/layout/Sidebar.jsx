import React from "react";

export default function Sidebar({
  navigation,
  activePage,
  navigateTo,
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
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
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? "»" : "«"}
          </button>
        </div>

        <div className="sidebar-label">FAMILY</div>
        <nav className="main-nav">
          {navigation.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${activePage === item.id ? "nav-item-active" : ""}`}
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
          <div className="sidebar-footer-icon">♥</div>
          <div className="sidebar-footer-text">
            <strong>Our Family</strong>
            <span>One place for everything</span>
          </div>
        </div>
      </aside>
    </>
  );
}
