
import useAuthSession from "../features/authentication/useAuthSession";
import Dashboard from "../features/dashboard/Dashboard";
import FamilyCalendar from "../features/family-calendar/FamilyCalendar";
import TasksChoresPage from "../features/tasks/TasksChores";
import SettingsPage from "../features/settings/SettingsPage";
import ModulePlaceholder from "../shared/components/ModulePlaceholder";
import { navigation } from "./navigation/navigation";
import AppLayout from "./layout/AppLayout";
import LoginScreen from "../features/authentication/LoginScreen";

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
      renderPage={({ activePage, navigateTo, today }) => {
        if (activePage === "dashboard") {
          return (
            <Dashboard
              today={today}
              navigateTo={navigateTo}
              householdId={householdInfo.household.id}
            />
          );
        }

        if (activePage === "tasks") {
          return (
            <TasksChoresPage householdId={householdInfo.household.id} />
          );
        }

        if (activePage === "calendar") {
          return (
            <FamilyCalendar
              householdId={householdInfo.household.id}
              userId={householdInfo.user.id}
            />
          );
        }

        if (activePage === "settings") {
          return <SettingsPage householdId={householdInfo.household.id} />;
        }

        return (
          <ModulePlaceholder
            page={navigation.find((item) => item.id === activePage)}
            navigateTo={navigateTo}
          />
        );
      }}
    />
  );
}

export default App;
