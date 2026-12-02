// Standalone Watch Party app: pick a production, step through beats, and chat with the AI agent.
// SignInGate shows this only after sign-in, and returns to sign-in if the session ends.

import { useEffect, useRef, useState } from 'react'
import { apiRequest } from './api/client'
import { activeCompanion } from './companions'
import './App.css'

function App({ onSignOut, onSessionEnded }) {
  const [productions, setProductions] = useState([])
  const [session, setSession] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [loadingProductions, setLoadingProductions] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const messageListRef = useRef(null)

  // A 401 means WPAserver no longer recognizes the sign-in, so go back to the passcode screen.
  function reportError(requestError, prefix = '') {
    if (requestError?.status === 401) {
      onSessionEnded()
      return
    }
    setError(`${prefix}${requestError.message}`)
  }

  useEffect(() => {
    const ended = (requestError) => {
      if (requestError?.status !== 401) return false
      onSessionEnded()
      return true
    }
    apiRequest('/productions?size=100&sort=title,asc')
      .then((data) => setProductions(data.content ?? []))
      .catch((requestError) => ended(requestError) || setError(requestError.message))
      .finally(() => setLoadingProductions(false))

    activeCompanion.loadHistory()
      .then(setMessages)
      .catch((requestError) => ended(requestError) || setError(`Ghost connection: ${requestError.message}`))
  }, [onSessionEnded])

  useEffect(() => {
    if (messageListRef.current) {
      messageListRef.current.scrollTop = messageListRef.current.scrollHeight
    }
  }, [messages, busy])

  async function openProduction(production) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const savedSession = await apiRequest(
        `/sessions/production/${production.id}/open`,
        { method: 'POST' },
      )
      setSession(savedSession)
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    setBusy(true)
    setError('')
    try {
      await onSignOut()
    } catch (signOutError) {
      setError(signOutError.message)
      setBusy(false)
    }
  }

  async function sendBeat(direction) {
    if (!session || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const candidate = await apiRequest(`/sessions/${session.id}/${direction}-candidate`)
      const prompt = activeCompanion.formatBeatMessage(session.productionTitle, candidate)
      const reply = await activeCompanion.sendMessage(prompt)
      setMessages((current) => [
        ...current,
        { sender: 'Human', text: prompt },
        { sender: activeCompanion.name, text: reply },
      ])

      try {
        const updatedSession = await apiRequest(`/sessions/${session.id}/sent`, {
          method: 'POST',
          body: JSON.stringify({ beatId: candidate.id }),
        })
        setSession(updatedSession)
      } catch {
        setError('Ghost received the beat, but Watch Party could not save your place. Refresh before sending another beat.')
      }
    } catch (requestError) {
      if (requestError.status === 204) {
        setNotice(direction === 'next'
          ? 'You are at the last beat.'
          : 'You are at the first beat, or no beat has been sent yet.')
      } else {
        reportError(requestError)
      }
    } finally {
      setBusy(false)
    }
  }

  async function sendChatMessage(event) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || busy) return

    setBusy(true)
    setError('')
    setNotice('')
    try {
      const reply = await activeCompanion.sendMessage(text)
      setMessages((current) => [
        ...current,
        { sender: 'Human', text },
        { sender: activeCompanion.name, text: reply },
      ])
      setDraft('')
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  if (!session) {
    return (
      <main className="app-shell picker-shell">
        <header className="brand-header">
          <div className="brand-mark" aria-hidden="true">WP</div>
          <div>
            <p className="eyebrow">An AI agent watch party</p>
            <h1>Watch Party</h1>
          </div>
          <span className="connection-badge">
            <span className="status-dot" />
            {activeCompanion.name}
          </span>
          <button type="button" className="sign-out-button" onClick={signOut} disabled={busy}>
            Sign out
          </button>
        </header>

        <section className="picker-content" aria-labelledby="production-heading">
          <p className="eyebrow">Choose where to pick up</p>
          <h2 id="production-heading">Your productions</h2>
          <p className="muted-copy">
            Opening a production resumes your saved place. It won’t send a beat until you choose Next or Previous.
          </p>

          {error && <div className="alert alert-error" role="alert">{error}</div>}
          {loadingProductions && <p className="loading-copy">Finding your productions…</p>}
          {!loadingProductions && productions.length === 0 && !error && (
            <div className="empty-state">
              <span className="empty-icon" aria-hidden="true">♪</span>
              <h3>No productions yet</h3>
              <p>Once productions are added to the Watch Party API, they’ll appear here.</p>
            </div>
          )}

          <div className="production-grid">
            {productions.map((production) => (
              <button
                className="production-card"
                key={production.id}
                type="button"
                onClick={() => openProduction(production)}
                disabled={busy}
              >
                <span className="production-type">{production.mediaType || 'Production'}</span>
                <span className="production-title">{production.title}</span>
                <span className="production-description">
                  {production.description || 'Open or resume your saved place.'}
                </span>
                <span className="card-action">{busy ? 'Opening…' : 'Open production'} <span aria-hidden="true">→</span></span>
              </button>
            ))}
          </div>
        </section>
        <footer className="app-footer">Your progress is saved in your local database.</footer>
      </main>
    )
  }

  const currentBeat = session.currentBeat
  const beatPosition = currentBeat
    ? `Scene ${currentBeat.sceneNumber} · Beat ${currentBeat.beatNumber}`
    : 'Ready when you are'

  return (
    <main className="app-shell watch-shell">
      <header className="watch-header">
        <button className="back-button" type="button" onClick={() => {
          setSession(null)
          setError('')
          setNotice('')
        }} aria-label="Exit Watch Party and return to production selection">
          <span aria-hidden="true">×</span>
        </button>
        <div className="watch-title">
          <p className="eyebrow">Watching with {activeCompanion.name}</p>
          <h1>{session.productionTitle}</h1>
          <p className="watch-position">{beatPosition}</p>
        </div>
        <div className="transport-controls" aria-label="Beat controls">
          <button type="button" className="transport-button secondary" onClick={() => sendBeat('previous')} disabled={busy}>
            <span aria-hidden="true">←</span> Previous
          </button>
          <button type="button" className="transport-button primary" onClick={() => sendBeat('next')} disabled={busy}>
            {busy ? 'Sending…' : 'Next'} <span aria-hidden="true">→</span>
          </button>
        </div>
      </header>

      <section className="watch-layout">
        <aside className="beat-card" aria-label="Last beat sent">
          <div className="beat-card-top">
            <span className="eyebrow">Last beat sent</span>
            <span className="beat-symbol" aria-hidden="true">♪</span>
          </div>
          {currentBeat ? (
            <>
              <p className="beat-scene">{currentBeat.sceneTitle}</p>
              <h2>Beat {currentBeat.beatNumber}</h2>
              {(currentBeat.lighting || currentBeat.setLayout || currentBeat.blocking) && (
                <section className="stage-details" aria-label="Stage notes">
                  <h3>Stage notes</h3>
                  {currentBeat.setLayout && <p><strong>Set:</strong> {currentBeat.setLayout}</p>}
                  {currentBeat.lighting && <p><strong>Lighting:</strong> {currentBeat.lighting}</p>}
                  {currentBeat.blocking && <p><strong>Blocking:</strong> {currentBeat.blocking}</p>}
                </section>
              )}
              <div className="beat-content">{currentBeat.content}</div>
            </>
          ) : (
            <div className="unstarted-copy">
              <h2>No beat sent yet</h2>
              <p>Press Next to send the first beat to {activeCompanion.name}.</p>
            </div>
          )}
          <p className="saved-note"><span className="status-dot" /> Saved when sent</p>
        </aside>

        <section className="conversation" aria-label={`Conversation with ${activeCompanion.name}`}>
          <div className="conversation-heading">
            <div>
              <p className="eyebrow">Your conversation</p>
              <h2>Talk it through</h2>
            </div>
            <span className="connector-label">{activeCompanion.name} connector</span>
          </div>

          <div className="message-list" ref={messageListRef} aria-live="polite">
            {messages.length === 0 ? (
              <div className="conversation-empty">
                <span className="conversation-star" aria-hidden="true">✦</span>
                <p>Send a beat when you’re ready, or just say hello.</p>
                <p className="muted-copy">There’s no rush to move on. Stay on a beat and talk as long as you like.</p>
              </div>
            ) : messages.map((message, index) => (
              <article
                className={`message ${message.sender === 'Human' ? 'message-human' : 'message-companion'}`}
                key={`${index}-${message.sender}`}
              >
                <p className="message-sender">{message.sender === 'Human' ? 'You' : message.sender}</p>
                <p className="message-text">{message.text}</p>
              </article>
            ))}
            {busy && <p className="thinking-indicator"><span className="status-dot" /> {activeCompanion.name} is thinking…</p>}
          </div>

          {notice && <p className="inline-notice" role="status">{notice}</p>}
          {error && <div className="alert alert-error" role="alert">{error}</div>}

          <form className="message-form" onSubmit={sendChatMessage}>
            <label className="visually-hidden" htmlFor="chat-message">Message {activeCompanion.name}</label>
            <textarea
              id="chat-message"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={`Message ${activeCompanion.name}…`}
              rows={2}
              disabled={busy}
            />
            <button type="submit" className="send-button" disabled={busy || !draft.trim()}>
              Send
            </button>
          </form>
        </section>
      </section>
    </main>
  )
}

export default App
