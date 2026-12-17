
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    'Supabase configuration is missing. Check your .env.local file.'
  )
}

const rememberPreferenceKey = 'family-hub-remember-session'

// Store sessions in localStorage when "Keep me signed in" is selected.
// Otherwise, use sessionStorage, which normally clears when the browser
// session ends.
const sessionStorageAdapter = {
  getItem(key) {
    const remember = localStorage.getItem(rememberPreferenceKey) === 'true'

    return remember
      ? localStorage.getItem(key)
      : sessionStorage.getItem(key)
  },

  setItem(key, value) {
    const remember = localStorage.getItem(rememberPreferenceKey) === 'true'

    const preferredStorage = remember ? localStorage : sessionStorage
    const otherStorage = remember ? sessionStorage : localStorage

    otherStorage.removeItem(key)
    preferredStorage.setItem(key, value)
  },

  removeItem(key) {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
  },
}

export function setRememberSession(remember) {
  localStorage.setItem(rememberPreferenceKey, String(remember))
}

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
  {
    auth: {
      storage: sessionStorageAdapter,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
)
