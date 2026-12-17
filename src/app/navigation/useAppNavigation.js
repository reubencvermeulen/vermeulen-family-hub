
import { useEffect, useState } from "react";
import { navigation } from "./navigation";

function useAppNavigation(householdInfo) {
  const persistenceKey = `family-hub-navigation-${householdInfo.household.id}-${householdInfo.user.id}`;

  function readSavedPage() {
    try {
      const saved = JSON.parse(
        localStorage.getItem(persistenceKey) || "{}"
      );

      const validPage = navigation.some(
        (item) => item.id === saved.activePage
      );

      return validPage ? saved.activePage : "dashboard";
    } catch {
      return "dashboard";
    }
  }

  const [activePage, setActivePage] = useState(readSavedPage);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(
        persistenceKey,
        JSON.stringify({ activePage })
      );
    } catch {
      // The app remains usable if local storage is unavailable.
    }
  }, [activePage, persistenceKey]);

  function navigateTo(page) {
    if (!navigation.some((item) => item.id === page)) return;

    setActivePage(page);
    setMobileSidebarOpen(false);
  }

  return {
    activePage,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    navigateTo,
  };
}

export default useAppNavigation;
