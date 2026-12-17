import React from "react";

export default function Header({ currentPage, displayName, onSignOut, onOpenMobileMenu }) {
  return (
    <header className="topbar">
      <button
        className="menu-button"
        aria-label="Open navigation"
        onClick={onOpenMobileMenu}
      >
        ☰
      </button>
      <div className="breadcrumb">
        <span>Family Hub</span>
        <span className="breadcrumb-divider">/</span>
        <strong>{currentPage?.label}</strong>
      </div>
      <div className="topbar-right">
        <span className="signed-in-name">{displayName}</span>
        <button className="sign-out-button" onClick={onSignOut}>Sign out</button>
        <div className="profile-avatar">V</div>
      </div>
    </header>
  );
}
