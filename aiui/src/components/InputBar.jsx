// Message box and Send button, with word suggestions while typing.

import { useRef, useEffect, useState } from "react";

// Collects user input/message and updates inputBox. Button activates sendMessage.
const InputBar = ({inputBox,setInputBox,onSend}) => {
  const textareaRef = useRef(null);
  const [suggestions, setSuggestions] = useState([]);
  const [wordRange, setWordRange] = useState(null);

  useEffect(() => {
    if (!inputBox && textareaRef.current) {
      textareaRef.current.style.height = "42px";
    }
  }, [inputBox]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return undefined;

    const cursor = textarea.selectionStart;
    const beforeCursor = inputBox.slice(0, cursor);
    const match = beforeCursor.match(/[A-Za-z][A-Za-z'-]{2,}$/);

    if (!match) {
      setSuggestions([]);
      setWordRange(null);
      return undefined;
    }

    const word = match[0];
    const start = cursor - word.length;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        // Send only the current word to Datamuse; the rest of the draft stays local.
        const response = await fetch(
          `https://api.datamuse.com/words?sp=${encodeURIComponent(word)}&max=5`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error("Suggestion lookup failed");

        const matches = await response.json();
        const nextSuggestions = matches
          .map((item) => item.word)
          .filter((item) => item && item.toLowerCase() !== word.toLowerCase());

        setSuggestions(nextSuggestions);
        setWordRange({ start, end: cursor });
      } catch (error) {
        if (error.name !== "AbortError") {
          setSuggestions([]);
          setWordRange(null);
        }
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [inputBox]);

  const replaceWord = (replacement) => {
    if (!wordRange) return;

    const nextValue = `${inputBox.slice(0, wordRange.start)}${replacement}${inputBox.slice(wordRange.end)}`;
    setInputBox(nextValue);
    setSuggestions([]);
    setWordRange(null);

    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      const nextCursor = wordRange.start + replacement.length;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(nextCursor, nextCursor);
    });
  };

  return (
    <div className="inputBar">
    <div className="inputFieldWrap">
      {suggestions.length > 0 && (
        <div className="spellingSuggestions" role="listbox" aria-label="Spelling suggestions">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="spellingSuggestion"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => replaceWord(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
      <textarea
        ref={textareaRef}
        value={inputBox}
        className="inputField"
        placeholder="chat"
        rows={1}
        lang="en-CA"
        spellCheck="true"
        autoCorrect="on"
        autoCapitalize="sentences"
        onChange={(e) => setInputBox(e.target.value)}
        onInput={(e) => { e.target.style.height = "auto"; e.target.style.height = e.target.scrollHeight + "px"; }}
      />
    </div>
    <button className="sendBtn" onClick={onSend}>send</button>
    </div>
  );
};

export default InputBar;

//Every time the user types a character, onChange fires and updates the state.
// e is the event (the keystroke), and e.target.value is what's currently in the input field.
