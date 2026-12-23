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

// The service worker receives photos shared from Android's system share sheet.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => registration.update())
      .catch((error) => {
        console.error('Family Hub service worker registration failed:', error)
      })
  })
}
