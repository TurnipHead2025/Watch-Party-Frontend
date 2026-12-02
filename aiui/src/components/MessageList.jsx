// Shows the chat messages, with *actions* in italics and a speaker button for text-to-speech.

import {useRef, useEffect} from "react";

// Theater Ghost uses asterisks for physical actions and internal thoughts.
// Keep unmatched asterisks literal so ordinary text is never silently lost.
const renderMessageText = (text) => {
  const parts = String(text ?? "").split(/(\*[^*\n]+\*)/g);

  return parts.map((part, index) => {
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }

    return <span key={index}>{part}</span>;
  });
};

// playingText comes from Chat.jsx — it's the text of whichever message is currently playing (or null).
// loadingText marks the message waiting for ElevenLabs audio (or null).
// onSpeak is speakMessage from Chat.jsx — it handles play/stop/cache logic.
const MessageList = ({messages, onSpeak, playingText, loadingText, ttsError}) => {
  const messagesEndRef = useRef(null);
  
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({behavior: "smooth"});
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  return (
    // For each message, show sender + text. Theater Ghost messages get an audio button.
    // The icon swaps based on whether THIS message's text matches what's currently playing.
    <div className="chatContainer">
       {messages.map((message, index) =>(
        <div key={index} className={message.sender==="Human"? "UserMessBox": "AiMessBox"} >
          <p> {message.sender}: {renderMessageText(message.text)} </p>
          {message.sender === "Theater Ghost" && (
            // Tap once -> plays. Tap again on same message -> stops. A loading
            // button is disabled so a slow API response cannot cause repeat taps.
            // All logic lives in speakMessage (Chat.jsx). This button just calls it.
            <button
              onClick={() => onSpeak(message.text)}
              disabled={loadingText !== null}
              aria-label={loadingText === message.text ? "Loading voice" : playingText === message.text ? "Stop voice" : "Play voice"}
              title={loadingText === message.text ? "Loading voice..." : playingText === message.text ? "Stop voice" : "Play voice"}
            >
              {loadingText === message.text ? <span className="tts-spinner" aria-hidden="true" /> : playingText === message.text ? "🔇" : "🔊"}
            </button>
          )}
          {ttsError && messages[messages.length - 1] === message && (
            <span className="tts-error" role="alert">Voice unavailable: {ttsError}</span>
          )}
        </div> 
       ))}
       <div ref={messagesEndRef}></div>
    </div>
  );
};


export default MessageList