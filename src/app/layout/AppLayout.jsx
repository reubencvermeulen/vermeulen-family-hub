import React, { useEffect, useState } from "react";
import { navigation } from "../navigation/navigation";
import Sidebar from "./Sidebar";
import Header from "./Header";

export default function AppLayout({ householdInfo, onSignOut, renderPage }) {
  const persistenceKey = `family-hub-navigation-${householdInfo.household.id}-${householdInfo.user.id}`;

  function readSavedPage() {
    try {
      const saved = JSON.parse(localStorage.getItem(persistenceKey) || "{}");
      const validPage = navigation.some((item) => item.id === saved.activePage);
      return validPage ? saved.activePage : "dashboard";
    } catch {
      return "dashboard";
    }
  }

  const [activePage, setActivePage] = useState(readSavedPage);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const currentPage = navigation.find((item) => item.id === activePage);

  const today = new Date().toLocaleDateString("en-CA", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  useEffect(() => {
    try {
      localStorage.setItem(persistenceKey, JSON.stringify({ activePage }));
    } catch {
      // The app remains usable if local storage is unavailable.
    }
  }, [activePage, persistenceKey]);

  function navigateTo(page) {
    if (!navigation.some((item) => item.id === page)) return;
    setActivePage(page);
    setMobileSidebarOpen(false);
  }

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-is-collapsed" : ""}`}>
      <Sidebar
        navigation={navigation}
        activePage={activePage}
        navigateTo={navigateTo}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((previous) => !previous)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />
      <main className="main-area">
        <Header
          currentPage={currentPage}
          displayName={householdInfo.displayName}
          onSignOut={onSignOut}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
        />
        <div className="page-content">
          {renderPage({ activePage, navigateTo, today })}
        </div>
      </main>
    </div>
  );
}
