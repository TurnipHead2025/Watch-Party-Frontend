// Sends Watch Party requests (productions, sessions, beats) through WPAserver.

const API_BASE_URL = import.meta.env.VITE_WATCH_PARTY_API_URL || '/api'

export async function apiRequest(path, options = {}) {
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
    const error = new Error(detail || `Watch Party API returned HTTP ${response.status}.`)
    error.status = response.status
    throw error
  }

  return response.json()
}
