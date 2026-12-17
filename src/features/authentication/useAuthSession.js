
import { useEffect, useState } from "react";
import {
  supabase,
  setRememberSession,
} from "../../services/supabase/client";
import { getCurrentHousehold } from "../../services/household/householdService";

function useAuthSession() {
  const [session, setSession] = useState(null);
  const [householdInfo, setHouseholdInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadHousehold(currentSession) {
      try {
        const info = await getCurrentHousehold();

        if (isMounted) {
          setSession(currentSession);
          setHouseholdInfo(info);
          setAuthError("");
        }
      } catch (error) {
        if (isMounted) {
          setAuthError(
            error.message || "Unable to load your family household."
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    async function loadSession() {
      const {
        data: { session: currentSession },
        error,
      } = await supabase.auth.getSession();

      if (error) {
        if (isMounted) {
          setAuthError(error.message);
          setLoading(false);
        }
        return;
      }

      if (currentSession) {
        await loadHousehold(currentSession);
      } else if (isMounted) {
        setLoading(false);
      }
    }

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (event === "SIGNED_OUT") {
        setSession(null);
        setHouseholdInfo(null);
        setLoading(false);
      }

      if (event === "SIGNED_IN" && newSession) {
        setLoading(true);
        setTimeout(() => loadHousehold(newSession), 0);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleSignIn(email, password, rememberMe) {
    setAuthError("");
    setRememberSession(rememberMe);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setAuthError(error.message);
      return;
    }

    try {
      const info = await getCurrentHousehold();
      setSession(data.session);
      setHouseholdInfo(info);
    } catch (error) {
      setAuthError(
        error.message || "You signed in, but we couldn't load your household."
      );
    }
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();

    if (error) setAuthError(error.message);
  }

  return {
    session,
    householdInfo,
    loading,
    authError,
    handleSignIn,
    handleSignOut,
  };
}

export default useAuthSession;
