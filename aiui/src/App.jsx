// AIUI root: shows the passcode sign-in screen, then the Chat page once signed in.

import { useCallback, useEffect, useState } from "react";
import Chat from "./pages/Chat";
import { companionFetch } from "./utils/companionApi";
import { AccountControlsContext } from "./utils/accountControlsContext";

async function authRequest(path, options) {
  const response = await companionFetch(`/auth/${path}`, options);
  if (response.status === 503) {
    throw new Error("AIUI login is not configured in WPAserver.");
  }
  if (response.status === 401 && path === "session") return null;
  if (response.status === 401 && path === "login") {
    throw new Error("Incorrect passcode.");
  }
  if (!response.ok) throw new Error(`Sign-in service returned HTTP ${response.status}.`);
  const result = await response.json();
  if (path !== "logout" && (typeof result.profile !== "string" || !result.profile)) {
    throw new Error("The sign-in service did not return a profile.");
  }
  return result;
}

function authPost(data) {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  };
}

function App() {
  const [profile, setProfile] = useState(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    authRequest("session", { signal: controller.signal })
      .then((session) => {
        if (!controller.signal.aborted) setProfile(session?.profile ?? null);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(`Could not check sign-in: ${failure.message}`);
      })
      .finally(() => {
        if (!controller.signal.aborted) setChecking(false);
      });
    return () => controller.abort();
  }, []);

  const chatFetch = useCallback(async (path, options) => {
    const response = await companionFetch(path, options);
    if (response.status === 401) {
      setProfile(null);
      setError("Your session ended. Please sign in again.");
    }
    return response;
  }, []);

  async function signIn(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setShowPasscode(false);
    setError("");
    try {
      await authRequest("login", authPost({ passcode }));
      setPasscode("");
      const session = await authRequest("session");
      if (!session) {
        throw new Error("The browser did not keep the sign-in cookie. Use HTTPS or check WPAserver's local HTTP cookie setting.");
      }
      setProfile(session.profile);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await authRequest("logout", authPost({}));
      setProfile(null);
    } catch (failure) {
      setError(`Could not sign out: ${failure.message}`);
    } finally {
      setBusy(false);
    }
  }

  if (profile) {
    return (
      <AccountControlsContext.Provider value={{ signOut, busy, error }}>
        <Chat key={profile} profile={profile} apiFetch={chatFetch} />
      </AccountControlsContext.Provider>
    );
  }

  return (
    <main className="aiui-sign-in">
      <h1>Sign in to Watch Party</h1>
      {checking ? <p role="status">Checking your session...</p> : (
        <form onSubmit={signIn}>
          <label htmlFor="aiui-passcode">Passcode</label>
          <div className="aiui-passcode-row">
            <input
              id="aiui-passcode"
              type={showPasscode ? "text" : "password"}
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
              className="aiui-passcode-toggle"
              type="button"
              aria-label={showPasscode ? "Hide passcode" : "Show passcode"}
              aria-controls="aiui-passcode"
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
          <button type="submit" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}

export default App
