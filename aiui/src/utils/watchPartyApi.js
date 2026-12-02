// Sends Watch Party requests (productions, sessions, beats) through WPAserver's /watch-party-api.

const API_BASE_URL = import.meta.env.VITE_WATCH_PARTY_API_URL || '/watch-party-api'

export async function watchPartyRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  if (response.status === 204) {
    const error = new Error('No beat is available in that direction.')
    error.status = 204
    throw error
  }

  if (!response.ok) {
    const detail = await response.text()
    throw new Error(detail || `Watch Party API returned HTTP ${response.status}.`)
  }

  return response.json()
}
