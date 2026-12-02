// The main AIUI chat page: messages, history, sending, text-to-speech, and Watch Party mode.

import {useState, useEffect, useRef} from "react";
import MessageList from "../components/MessageList";
import InputBar from "../components/InputBar";
import TokenCounter from "../components/TokenCounter";
import AttachmentBar from "../components/AttachmentBar";
import { findCompletedPendingTurn, normalizeHistory } from "../utils/chatHistory";
import { watchPartyRequest } from "../utils/watchPartyApi";
import { companionFetch } from "../utils/companionApi";
import { formatBeatMessage } from "../../../shared/formatBeatMessage.js";


function readStoredWatchSession(ACTIVE_WATCH_SESSION_KEY) {
  const stored = localStorage.getItem(ACTIVE_WATCH_SESSION_KEY);
  if (!stored) return null;

  try {
    const session = JSON.parse(stored);
    return Number.isInteger(session?.id) ? session : null;
  } catch {
    localStorage.removeItem(ACTIVE_WATCH_SESSION_KEY);
    return null;
  }
}

const Chat = ({ profile = "sheri", apiFetch = companionFetch }) => {
    // Keep Sheri's existing browser state without sharing it with demo profiles.
    const suffix = profile === "sheri" ? "" : `:${profile}`;
    const DRAFT_KEY = `watch_party_chat_draft${suffix}`;
    const PENDING_TURN_KEY = `watch_party_pending_turn${suffix}`;
    const ACTIVE_WATCH_SESSION_KEY = `watch_party_active_session${suffix}`;
    const[messages, setMessages] =useState([]);
    const[historyError, setHistoryError] =useState("");
    const[watchSession, setWatchSession] = useState(() => readStoredWatchSession(ACTIVE_WATCH_SESSION_KEY));
    const[watchModeEnabled, setWatchModeEnabled] =useState(() => Boolean(watchSession));
    const[isRestoringWatchSession, setIsRestoringWatchSession] =useState(() => Boolean(watchSession));
    const[showProductionPicker, setShowProductionPicker] =useState(false);
    const[productions, setProductions] =useState([]);
    const[loadingProductions, setLoadingProductions] =useState(false);
    const[openingProduction, setOpeningProduction] =useState(false);
    const[isSendingBeat, setIsSendingBeat] =useState(false);
    const[watchPartyError, setWatchPartyError] =useState("");
    const[watchPartyNotice, setWatchPartyNotice] =useState("");
  // Initialize the input from localStorage once on mount.
  // Using the lazy initializer function avoids re-reading localStorage on every re-render.
  const[inputBox, setInputBox]=useState(() => localStorage.getItem(DRAFT_KEY) || "");
    const[tokens, setTokens]= useState(0);
    const[isThinking, setIsThinking]= useState(false);
    const[pendingImage, setPendingImage]= useState(null);

    const audioCache =useRef(new Map ()); //saves audio by text
    const audioCurrent= useRef(null);    //what's currently playing
    const currentText = useRef(null);  // the text of the audio object
    const isFetching = useRef(false);   // guard against double-tap race condition
    const historyEntries = useRef([]);
    const historyLoaded = useRef(false);
    const [playingText, setPlayingText] = useState(null); //the icon toggle
    const [loadingText, setLoadingText] = useState(null); //message currently waiting for ElevenLabs
    const [ttsError, setTtsError] = useState(null); //last user-visible TTS failure

    // Token counter: shows last request's token cost vs the 100k TPM limit.
    // On load, grab the most recent history entry's token count as the starting value.
   useEffect(() => {
    let pollTimer;
    let cancelled = false;

    const applyHistory = (data) => {
      historyEntries.current = data;
      historyLoaded.current = true;
      setHistoryError("");
      const lastEntry = data[data.length - 1];
      setTokens(lastEntry?.tokens || 0);
      setMessages(normalizeHistory(data.slice(-40)));
    };

    const loadHistory = async () => {
      const response = await apiFetch("/history");
      if (!response.ok) {
        throw new Error(`History request failed (${response.status})`);
      }

      const data = await response.json();
      if (!Array.isArray(data)) {
        throw new Error("History response was not a list");
      }
      if (cancelled) return;

      applyHistory(data);
      const pending = JSON.parse(sessionStorage.getItem(PENDING_TURN_KEY) || "null");
      if (!pending?.message) return;

      const completed = findCompletedPendingTurn(data, pending);
      if (completed) {
        sessionStorage.removeItem(PENDING_TURN_KEY);
        setTokens(completed.tokens || 0);
        return;
      }

      const loaded = normalizeHistory(data.slice(-40));
      if (!loaded.some((entry) => entry.sender === "Human" && entry.text === pending.message)) {
        loaded.push({ sender: "Human", text: pending.message });
      }
      setMessages(loaded);
      setIsThinking(true);

      pollTimer = window.setInterval(async () => {
        try {
          const pollResponse = await apiFetch("/history");
          if (!pollResponse.ok) {
            throw new Error(`History refresh failed (${pollResponse.status})`);
          }
          const latest = await pollResponse.json();
          if (!Array.isArray(latest)) {
            throw new Error("History response was not a list");
          }

          historyEntries.current = latest;
          const finished = findCompletedPendingTurn(latest, pending);
          if (!finished) return;

          sessionStorage.removeItem(PENDING_TURN_KEY);
          setMessages(normalizeHistory(latest.slice(-40)));
          setTokens(finished.tokens || 0);
          setIsThinking(false);
          setHistoryError("");
          window.clearInterval(pollTimer);
        } catch (error) {
          if (!cancelled) setHistoryError(error.message);
        }
      }, 2000);
    };

    loadHistory().catch((error) => {
      if (!cancelled) setHistoryError(error.message);
    });

    return () => {
      cancelled = true;
      if (pollTimer) window.clearInterval(pollTimer);
    };
}, [apiFetch, PENDING_TURN_KEY]);

  const storedWatchSessionId = useRef(watchSession?.id).current;

  useEffect(() => {
    if (!storedWatchSessionId) return undefined;
    let cancelled = false;

    watchPartyRequest(`/sessions/${storedWatchSessionId}`)
      .then((session) => {
        if (cancelled) return;
        setWatchSession(session);
        localStorage.setItem(ACTIVE_WATCH_SESSION_KEY, JSON.stringify({
          id: session.id,
          productionId: session.productionId,
          productionTitle: session.productionTitle,
        }));
      })
      .catch((error) => {
        if (cancelled) return;
        localStorage.removeItem(ACTIVE_WATCH_SESSION_KEY);
        setWatchSession(null);
        setWatchModeEnabled(false);
        setWatchPartyError(`Could not restore Watch Party: ${error.message}`);
      })
      .finally(() => {
        if (!cancelled) setIsRestoringWatchSession(false);
      });

    return () => {
      cancelled = true;
    };
  }, [storedWatchSessionId, ACTIVE_WATCH_SESSION_KEY]);

  // Persist draft text whenever input changes:
  // - Non-empty input => save draft
  // - Empty input => remove draft key
  // This gives "type once, keep forever" behavior until send succeeds or user clears manually.
  useEffect(() => {
    if (inputBox) {
      localStorage.setItem(DRAFT_KEY, inputBox);
    } else {
      localStorage.removeItem(DRAFT_KEY);
    }
  }, [inputBox, DRAFT_KEY]);

    // Function to fetch user message. store it then clear inputbox. Show user message by updating the array. turn on animation. Post user message in JSON format. Await response, add AI message to array. Update token Counter. Turn off animation

    const sendMessage = async(userText = inputBox, image = pendingImage, {clearDraft = true, restoreOnFailure = true, allowDuringBeat = false} = {}) => {
      const userMessage = userText;
      // Do nothing for whitespace-only submits.
      // This prevents clearing a saved draft accidentally when the input is effectively empty.
      if (!userMessage.trim() || isThinking || (isSendingBeat && !allowDuringBeat)) return false;
      if (clearDraft) {
        setInputBox("");
        setPendingImage(null);
      }
      setMessages(prev => [...prev, {sender:"Human", text: userMessage}]);
      setIsThinking(true);

     // Wrapped in try/catch so if the fetch fails (network, server crash, etc.)
    // Theater Ghost shows the actual error instead of freezing on the thinking animation forever
     try {
        if (!historyLoaded.current) {
          const historyResponse = await apiFetch("/history");
          if (!historyResponse.ok) {
            throw new Error(`History request failed (${historyResponse.status})`);
          }
          const history = await historyResponse.json();
          if (!Array.isArray(history)) {
            throw new Error("History response was not a list");
          }
          historyEntries.current = history;
          historyLoaded.current = true;
        }

        sessionStorage.setItem(PENDING_TURN_KEY, JSON.stringify({
          message: userMessage,
          historyLength: historyEntries.current.length,
          createdAt: Date.now(),
        }));

        const response = await apiFetch("/chat", {
          method: "POST",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify({message: userMessage, image})
        }); 

        if (!response.ok) {
          throw new Error(`Backend returned HTTP ${response.status}`);
        }

        const data = await response.json();
        console.log("Theater Ghost response:", {
          status: response.status,
          ok: response.ok,
          keys: Object.keys(data),
          responseLength: typeof data.response === "string" ? data.response.length : 0,
        });

        if (typeof data.response !== "string" || !data.response.trim()) {
          throw new Error("Backend returned an empty Ghost response");
        }

        setMessages(prev => [...prev, {sender:"Theater Ghost", text: data.response}]);
        setTokens(data.tokens);  // Replace with this request's token cost, not cumulative
        historyEntries.current = [
          ...historyEntries.current,
          { user: userMessage, assistant: data.response, tokens: data.tokens },
        ];
        // Message reached backend successfully, so this draft is now complete.
        // Clear stored draft to avoid repopulating old text on next refresh. And clear image.
        localStorage.removeItem(DRAFT_KEY);
        sessionStorage.removeItem(PENDING_TURN_KEY);
        if (clearDraft) setPendingImage(null);
        return true;
      } catch (err) {
        sessionStorage.removeItem(PENDING_TURN_KEY);
        setMessages(prev => [...prev, {sender:"Theater Ghost", text: `⚠️ Error: ${err.message}`}]);
        // If send fails, restore the user's original text so nothing is lost.
        // This keeps the promise: draft stays until a successful send or manual deletion.
        if (restoreOnFailure && clearDraft) setInputBox(userMessage);
        return false;
      } finally {
        setIsThinking(false);
      }
    }; 

    const openProductionPicker = async () => {
      setShowProductionPicker(true);
      setLoadingProductions(true);
      setWatchPartyError("");
      setWatchPartyNotice("");
      try {
        const page = await watchPartyRequest("/productions?size=100&sort=title,asc");
        if (!Array.isArray(page.content)) {
          throw new Error("Production list response was invalid.");
        }
        setProductions(page.content);
      } catch (error) {
        setWatchPartyError(`Could not load productions: ${error.message}`);
      } finally {
        setLoadingProductions(false);
      }
    };

    const selectProduction = async (production) => {
      setOpeningProduction(true);
      setWatchPartyError("");
      try {
        const session = await watchPartyRequest(
          `/sessions/production/${production.id}/open`,
          { method: "POST" },
        );
        setWatchSession(session);
        setWatchModeEnabled(true);
        localStorage.setItem(ACTIVE_WATCH_SESSION_KEY, JSON.stringify({
          id: session.id,
          productionId: session.productionId,
          productionTitle: session.productionTitle,
        }));
        setShowProductionPicker(false);
      } catch (error) {
        setWatchPartyError(`Could not open ${production.title}: ${error.message}`);
      } finally {
        setOpeningProduction(false);
      }
    };

    const turnOffWatchParty = () => {
      setWatchModeEnabled(false);
      setWatchSession(null);
      setWatchPartyError("");
      setWatchPartyNotice("");
      localStorage.removeItem(ACTIVE_WATCH_SESSION_KEY);
    };

    const sendBeat = async (direction) => {
      if (!watchSession?.id || isThinking || isSendingBeat) return;
      setIsSendingBeat(true);
      setWatchPartyError("");
      setWatchPartyNotice("");
      try {
        const candidate = await watchPartyRequest(
          `/sessions/${watchSession.id}/${direction}-candidate`,
        );
        const prompt = formatBeatMessage(watchSession.productionTitle, candidate);
        const delivered = await sendMessage(prompt, null, {
          clearDraft: false,
          restoreOnFailure: false,
          allowDuringBeat: true,
        });
        if (!delivered) return;

        const updatedSession = await watchPartyRequest(`/sessions/${watchSession.id}/sent`, {
          method: "POST",
          body: JSON.stringify({ beatId: candidate.id }),
        });
        setWatchSession(updatedSession);
        localStorage.setItem(ACTIVE_WATCH_SESSION_KEY, JSON.stringify({
          id: updatedSession.id,
          productionId: updatedSession.productionId,
          productionTitle: updatedSession.productionTitle,
        }));
      } catch (error) {
        if (error.status === 204) {
          setWatchPartyNotice(direction === "next"
            ? "You are at the last beat."
            : "You are at the first beat, or no beat has been sent yet.");
        } else {
          setWatchPartyError(error.message);
        }
      } finally {
        setIsSendingBeat(false);
      }
    };
    
     // TTS has three visible states: ready, loading, and playing.
     // We do not mark a message as playing until the browser successfully starts
     // the audio. That keeps an ElevenLabs quota/API error from looking like success.
    const speakMessage = async (text) => {

     // Step 1: Toggle — the same playing message stops and exits.
       if (currentText.current === text) {
          audioCurrent.current.pause();
          audioCurrent.current = null;
          currentText.current = null;
          setPlayingText(null);
          return;
        }

    // Step 2: Different message — stop whatever is playing
    if (audioCurrent.current) {
        audioCurrent.current.pause();
        audioCurrent.current = null;
        currentText.current = null;
      setPlayingText(null);
    }

    // Step 3: Guard against double-tap — bail if a fetch is already in flight
    if (isFetching.current) return;

    setTtsError(null);

    // Step 4: Get the audio (cache or fetch). The loading state is set before
    // the request so a slow synthesis cannot look like an ignored tap.
    let url;
    if (audioCache.current.has(text)) {
        url = audioCache.current.get(text);
    } else {
        isFetching.current = true;
      setLoadingText(text);
        try {
            const response = await apiFetch("/speak", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({text})
            });

        if (!response.ok) {
          let message = `Voice request failed (${response.status})`;
          try {
            const errorBody = await response.json();
            const details = errorBody.details || errorBody.error;
            if (details) message = details;
          } catch {
            // Keep the HTTP status when the backend did not return JSON.
          }
          throw new Error(message);
        }

            const blob = await response.blob();
        if (!blob.size || !blob.type.startsWith("audio/")) {
          throw new Error("Voice request returned no playable audio");
        }
            url = URL.createObjectURL(blob);
            audioCache.current.set(text, url);
      } catch (err) {
        setTtsError(err.message || "Voice playback failed");
        return;
        } finally {
            isFetching.current = false;
        setLoadingText(null);
        }
    }

    // Step 5: Play it and track it. Only switch to the playing state after
    // audio.play() resolves, because browsers reject playback when the source
    // is invalid or the backend returned an error body instead of audio.
    const audio = new Audio(url);
    audioCurrent.current = audio;
    currentText.current = text;

    try {
      await audio.play();
      setPlayingText(text);
    } catch {
      audioCurrent.current = null;
      currentText.current = null;
      setTtsError("The browser could not play the returned voice audio");
      return;
    }

    // Step 6: When it ends naturally, clean up
    audio.onended = () => {
        audioCurrent.current = null;
        currentText.current = null;
        setPlayingText(null);
    };
};


      return (
        <>
          {showProductionPicker && (
            <div className="watch-party-modal-backdrop" onKeyDown={(event) => {
              if (event.key === "Escape" && !openingProduction) setShowProductionPicker(false);
            }} onMouseDown={(event) => {
              if (event.target === event.currentTarget && !openingProduction) setShowProductionPicker(false);
            }}>
              <section className="watch-party-modal" role="dialog" aria-modal="true" aria-labelledby="watch-party-picker-title">
                <div className="watch-party-modal-header">
                  <div>
                    <p className="watch-party-eyebrow">Watch Party</p>
                    <h2 id="watch-party-picker-title">Choose a production</h2>
                  </div>
                  <button type="button" className="watch-party-close" onClick={() => setShowProductionPicker(false)} disabled={openingProduction} aria-label="Close production picker">×</button>
                </div>
                {watchPartyError && <p className="watch-party-error" role="alert">{watchPartyError}</p>}
                {loadingProductions ? (
                  <p className="watch-party-muted">Loading productions…</p>
                ) : productions.length ? (
                  <div className="watch-party-production-list">
                    {productions.map((production) => (
                      <button
                        type="button"
                        className="watch-party-production"
                        key={production.id}
                        onClick={() => selectProduction(production)}
                        disabled={openingProduction}
                      >
                        <span>
                          <strong>{production.title}</strong>
                          <small>{production.mediaType || "Production"}</small>
                        </span>
                        <span aria-hidden="true">→</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="watch-party-muted">No productions are available yet.</p>
                )}
              </section>
            </div>
          )}
          {historyError && <p className="history-error" role="alert">Chat history: {historyError}</p>}
          {/* playingText tells MessageList which message is currently playing so it can swap the icon */}
          <MessageList
            messages={messages}
            onSpeak={speakMessage}
            playingText={playingText}
            loadingText={loadingText}
            ttsError={ttsError}
          />

          <div className="ui-footer">
            <TokenCounter tokens={tokens} isThinking={isThinking} />
            <AttachmentBar
              onImagePick={setPendingImage}
              pendingImage={pendingImage}
              watchModeEnabled={watchModeEnabled}
              watchSession={watchSession}
              isRestoringWatchSession={isRestoringWatchSession}
              isThinking={isThinking}
              isSendingBeat={isSendingBeat}
              watchPartyError={!showProductionPicker ? watchPartyError : ""}
              watchPartyNotice={watchPartyNotice}
              onStartWatchParty={openProductionPicker}
              onSendBeat={sendBeat}
              onTurnOffWatchParty={turnOffWatchParty}
            />
            <InputBar inputBox={inputBox} setInputBox={setInputBox} onSend={() => sendMessage()}/>
          </div>
        </>
  )
}

export default Chat


//user picks photo
  // → InputBar calls onImagePick(dataURL)  (the name of the function)
  //   → which is actually setPendingImage(dataURL)  (The setter function)
  //     → which updates pendingImage state in Chat.jsx
  //       → which gets sent in the next message