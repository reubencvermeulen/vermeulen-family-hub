
import { lazy, Suspense } from "react";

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

  return (
    <AppLayout
      householdInfo={householdInfo}
      onSignOut={handleSignOut}
      renderPage={({ activePage, navigateTo, today }) => (
        <Suspense
          fallback={
            <div className="auth-loading">
              <p>Loading your Family Hub page...</p>
            </div>
          }
        >
          {activePage === "dashboard" ? (
            <Dashboard
              today={today}
              navigateTo={navigateTo}
              householdId={householdInfo.household.id}
            />
          ) : activePage === "tasks" ? (
            <TasksChoresPage
              householdId={householdInfo.household.id}
            />
            
          ) : activePage === "kitchen" ? (
            <KitchenPage
               householdId={householdInfo.household.id}
             />
            
          ) : activePage === "calendar" ? (
            <FamilyCalendar
              householdId={householdInfo.household.id}
              userId={householdInfo.user.id}
            />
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
