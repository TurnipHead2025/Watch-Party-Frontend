//bridge between the standalone Watch Party UI and the Flask chat backend

import { formatBeatMessage } from '../../../shared/formatBeatMessage.js'

async function ghostRequest(path, options) {
  const response = await fetch(`/ghost${path}`, options)
  if (!response.ok) {
    const error = new Error(`Ghost returned HTTP ${response.status}.`)
    error.status = response.status
    throw error
  }
  return response.json()
}

function mapHistoryEntry(entry) {
  const userText = entry.user ?? entry.Sheri ?? entry.sheri
  const companionText = entry.assistant ?? entry.Ghost ?? entry.ghost
  return [
    ...(typeof userText === 'string' ? [{ sender: 'Human', text: userText }] : []),
    ...(typeof companionText === 'string' ? [{ sender: 'Ghost', text: companionText }] : []),
  ]
}

export const chatConnector = {
  name: 'Ghost',

  async loadHistory() {
    const history = await ghostRequest('/history')
    return history.flatMap(mapHistoryEntry).slice(-80)
  },

  async sendMessage(message) {
    const data = await ghostRequest('/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, aiName: 'Ghost' }),
    })
    if (typeof data.response !== 'string' || !data.response.trim()) {
      throw new Error('Ghost returned an empty response.')
    }
    return data.response
  },

  formatBeatMessage(productionTitle, beat) {
    return formatBeatMessage(productionTitle, beat)
  },
}
