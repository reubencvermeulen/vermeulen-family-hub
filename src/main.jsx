import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { supabase } from './services/supabase/client'

supabase.auth.getSession().then(({ data, error }) => {
  if (error) {
    console.error('Supabase connection failed:', error.message)
  } else {
    console.log('Supabase connection successful!')
  }
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
