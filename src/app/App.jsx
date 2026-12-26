import { lazy, Suspense, useState } from "react";

import useAuthSession from "../features/authentication/useAuthSession";
import LoginScreen from "../features/authentication/LoginScreen";
import { navigation } from "./navigation/navigation";
import AppLayout from "./layout/AppLayout";

const Dashboard = lazy(() =>
  import("../features/dashboard/Dashboard")
);

const KitchenPage = lazy(() =>
  import("../features/kitchen/Kitchen")
);

const FamilyCalendar = lazy(() =>
  import("../features/family-calendar/FamilyCalendar")
);

const FamilyTreePage = lazy(() =>
  import("../features/family-tree/FamilyTreePage")
);

const SharedPhotoIntake = lazy(() =>
  import("../features/family-calendar/SharedPhotoIntake")
);

const TasksChoresPage = lazy(() =>
  import("../features/tasks/TasksChores")
);

const SettingsPage = lazy(() =>
  import("../features/settings/SettingsPage")
);

const ModulePlaceholder = lazy(() =>
  import("../shared/components/ModulePlaceholder")
);

function App() {
  const {
    session,
    householdInfo,
    loading,
    authError,
    handleSignIn,
    handleSignOut,
  } = useAuthSession();

  const [requestedKitchenMealId, setRequestedKitchenMealId] =
    useState(null);

  const [showSharedPhotoIntake, setShowSharedPhotoIntake] = useState(
    () => new URLSearchParams(window.location.search).get("shared") === "photo"
  );

  if (loading) {
    return (
      <div className="auth-loading">
        <div className="brand-icon">V</div>
        <p>Opening your Family Hub...</p>
      </div>
    );
  }

  if (!session || !householdInfo) {
    return <LoginScreen onSignIn={handleSignIn} error={authError} />;
  }

  function handleSelectKitchenMeal(mealId) {
    setRequestedKitchenMealId(mealId);
    // The Dashboard's navigateTo callback handles page navigation.
  }

  function clearSharedPhotoRoute() {
    const url = new URL(window.location.href);
    url.searchParams.delete("shared");
    url.searchParams.delete("shareError");
    window.history.replaceState({}, "", url.toString());
    setShowSharedPhotoIntake(false);
  }

  return (
    <AppLayout
      householdInfo={householdInfo}
      onSignOut={handleSignOut}
      renderPage={({ activePage, navigateTo, today, requestedTasksTab }) => (
        <Suspense
          fallback={
            <div className="auth-loading">
              <p>Loading your Family Hub page...</p>
            </div>
          }
        >
          {showSharedPhotoIntake ? (
            <SharedPhotoIntake
              householdId={householdInfo.household.id}
              userId={householdInfo.user.id}
              onClose={() => {
                clearSharedPhotoRoute();
                navigateTo("dashboard");
              }}
              onOpenCalendar={() => {
                clearSharedPhotoRoute();
                navigateTo("calendar");
              }}
            />
          ) : activePage === "dashboard" ? (
            <Dashboard
              today={today}
              navigateTo={navigateTo}
              householdId={householdInfo.household.id}
              onSelectKitchenMeal={(mealId) => {
                handleSelectKitchenMeal(mealId);
                navigateTo("kitchen");
              }}
            />
          ) : activePage === "tasks" ? (
            <TasksChoresPage
              householdId={householdInfo.household.id}
              initialTab={requestedTasksTab}
            />
          ) : activePage === "kitchen" ? (
            <KitchenPage
              householdId={householdInfo.household.id}
              requestedMealId={requestedKitchenMealId}
              onRequestedMealOpened={() =>
                setRequestedKitchenMealId(null)
              }
            />
          ) : activePage === "calendar" ? (
            <FamilyCalendar
              householdId={householdInfo.household.id}
              userId={householdInfo.user.id}
            />
          ) : activePage === "family-tree" ? (
            <FamilyTreePage householdId={householdInfo.household.id} />
          ) : activePage === "settings" ? (
            <SettingsPage
              householdId={householdInfo.household.id}
            />
          ) : (
            <ModulePlaceholder
              page={navigation.find((item) => item.id === activePage)}
              navigateTo={navigateTo}
            />
          )}
        </Suspense>
      )}
    />
  );
}

export default App;
