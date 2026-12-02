// Sign-in requests for the standalone app. They go through the /ghost proxy to WPAserver,
// which checks the passcode and keeps the signed-in profile in a cookie.

async function authRequest(path, options) {
  const response = await fetch(`/ghost/auth/${path}`, options)
  if (response.status === 503) {
    throw new Error('Sign-in is not configured in WPAserver.')
  }
  if (response.status === 401 && path === 'session') return null
  if (response.status === 401 && path === 'login') {
    throw new Error('Incorrect passcode.')
  }
  if (!response.ok) throw new Error(`Sign-in service returned HTTP ${response.status}.`)

  const result = await response.json()
  if (path !== 'logout' && (typeof result.profile !== 'string' || !result.profile)) {
    throw new Error('The sign-in service did not return a profile.')
  }
  return result
}

function post(data) {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }
}

export const checkSession = (signal) => authRequest('session', { signal })
export const login = (passcode) => authRequest('login', post({ passcode }))
export const logout = () => authRequest('logout', post({}))
