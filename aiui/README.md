# AIUI

AIUI is the main chat app for Watch Party, built with React and Vite. You sign
in with a passcode, chat with the AI agent, and can turn on **Watch Party** mode
to step through a production beat by beat while you talk about it.

## Features

- **Passcode sign-in.** Each profile has its own chat history.
- **Chat with the AI agent.** Replies show `*actions*` in italics.
- **Text-to-speech.** Select the speaker button on a reply to hear it.
- **Photo attachments.** Use the camera button to attach an image.
- **Watch Party mode.** Select **Start Watch Party** beside the camera button,
  pick a production, then use **Previous** and **Next** to send beats. Your
  place is saved only after the AI agent replies.
- **Draft recovery.** An unsent message, or a reply still in progress, survives
  a page refresh.
- **Token counter.** Shows how many tokens the last reply used.

## How it connects

AIUI never talks to the database or the AI model directly. Every request goes
to **WPAserver**, the Flask backend, which handles sign-in and forwards Watch
Party requests to the Spring Boot API.

In development, Vite forwards these paths to WPAserver at
`http://localhost:5001`:

| Path | Purpose |
|---|---|
| `/auth/...` | Sign in, check the session, and sign out |
| `/chat`, `/history` | Send messages and load chat history |
| `/speak` | Text-to-speech audio |
| `/watch-party-api/...` | Productions and Watch Party sessions |

To call a backend hosted somewhere else, set `VITE_API_BASE_URL` and
`VITE_WATCH_PARTY_API_URL`. These values are bundled into the browser app, so
**never put secrets in a `VITE_` variable.**

## Run locally

Start the backend services first: WPAserver on port 5001 and the Spring Boot API
on port 8080. Then, from this folder:

```powershell
npm ci
npm run dev
```

Open `http://localhost:5174` and sign in with a passcode.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server on port 5174 |
| `npm test` | Runs the tests (Vitest) |
| `npm run lint` | Checks the code (ESLint) |
| `npm run build` | Builds the production files into `dist/` |

## Project layout

```text
src/
  App.jsx          Sign-in screen; shows Chat once signed in
  pages/Chat.jsx   The chat page, history, text-to-speech, and Watch Party mode
  components/      Message list, message box, toolbar, and token counter
  utils/           Backend requests and chat-history helpers
  tests/           Vitest tests
```

`src/pages/Chat.jsx` imports the beat message format from `shared/formatBeatMessage.js`
at the repository root, so the `shared/` folder must sit beside this `aiui/` folder.
