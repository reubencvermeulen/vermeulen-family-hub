
import React, { useState } from "react";
import { navigation } from "../navigation/navigation";
import useAppNavigation from "../navigation/useAppNavigation";
import Sidebar from "./Sidebar";
import Header from "./Header";

export default function AppLayout({ householdInfo, onSignOut, renderPage }) {
  const {
    activePage,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    navigateTo,
  } = useAppNavigation(householdInfo);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const currentPage = navigation.find(
    (item) => item.id === activePage
  );

  const today = new Date().toLocaleDateString("en-CA", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-is-collapsed" : ""}`}>
      <Sidebar
        navigation={navigation}
        activePage={activePage}
        navigateTo={navigateTo}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() =>
          setSidebarCollapsed((previous) => !previous)
        }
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
