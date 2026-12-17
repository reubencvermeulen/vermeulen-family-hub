
import { supabase } from '../supabase/client'

export async function getCurrentHousehold() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) {
    throw userError
  }

  if (!user) {
    throw new Error('You must be signed in to access the household.')
  }

  const { data, error } = await supabase
    .from('household_members')
    .select(`
      household_id,
      display_name,
      role,
      households (
        id,
        name
      )
    `)
    .eq('user_id', user.id)
    .single()

  if (error) {
    throw error
  }

  return {
    user,
    displayName: data.display_name,
    role: data.role,
    household: data.households,
  }
}
