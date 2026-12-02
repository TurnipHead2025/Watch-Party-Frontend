// Entry point: starts the standalone Watch Party app (sign-in first) inside index.html's root div.

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import SignInGate from './SignInGate.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SignInGate />
  </StrictMode>,
)
