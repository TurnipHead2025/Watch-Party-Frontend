// Passcode sign-in screen for the standalone app. Shows App once WPAserver confirms a profile.

import { useCallback, useEffect, useState } from 'react'
import App from './App.jsx'
import { checkSession, login, logout } from './api/auth'

function SignInGate() {
  const [profile, setProfile] = useState(null)
  const [checking, setChecking] = useState(true)
  const [busy, setBusy] = useState(false)
  const [passcode, setPasscode] = useState('')
  const [showPasscode, setShowPasscode] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    checkSession(controller.signal)
      .then((session) => {
        if (!controller.signal.aborted) setProfile(session?.profile ?? null)
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(`Could not check sign-in: ${failure.message}`)
      })
      .finally(() => {
        if (!controller.signal.aborted) setChecking(false)
      })
    return () => controller.abort()
  }, [])

  const sessionEnded = useCallback(() => {
    setProfile(null)
    setError('Your session ended. Please sign in again.')
  }, [])

  async function signIn(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setShowPasscode(false)
    setError('')
    try {
      await login(passcode)
      setPasscode('')
      const session = await checkSession()
      if (!session) {
        throw new Error("The browser did not keep the sign-in cookie. Use HTTPS or check WPAserver's local HTTP cookie setting.")
      }
      setProfile(session.profile)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    try {
      await logout()
      setError('')
      setProfile(null)
    } catch (failure) {
      throw new Error(`Could not sign out: ${failure.message}`)
    }
  }

  if (profile) {
    return <App key={profile} onSignOut={signOut} onSessionEnded={sessionEnded} />
  }

  return (
    <main className="app-shell picker-shell">
      <header className="brand-header">
        <div className="brand-mark" aria-hidden="true">WP</div>
        <div>
          <p className="eyebrow">An AI agent watch party</p>
          <h1>Watch Party</h1>
        </div>
      </header>

      <section className="picker-content sign-in-card" aria-labelledby="sign-in-heading">
        <h2 id="sign-in-heading">Sign in</h2>
        <p className="muted-copy">Enter your passcode to see your productions and saved places.</p>
        {checking ? <p className="loading-copy" role="status">Checking your session…</p> : (
          <form className="sign-in-form" onSubmit={signIn}>
            <label htmlFor="wp-passcode">Passcode</label>
            <div className="passcode-row">
              <input
                id="wp-passcode"
                type={showPasscode ? 'text' : 'password'}
                autoComplete="current-password"
                autoCapitalize="none"
                spellCheck={false}
                required
                maxLength={256}
                disabled={busy}
                value={passcode}
                onChange={(event) => setPasscode(event.target.value)}
              />
              <button
                className="passcode-toggle"
                type="button"
                aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                aria-controls="wp-passcode"
                disabled={busy}
                onClick={() => setShowPasscode((visible) => !visible)}
              >
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="2.5" />
                  {showPasscode && <path d="m3 3 18 18" />}
                </svg>
              </button>
            </div>
            <button type="submit" className="send-button" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}
        {error && <div className="alert alert-error" role="alert">{error}</div>}
      </section>
    </main>
  )
}

export default SignInGate
