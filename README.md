# Watch Party — Frontend

Watch a stage production beat by beat with an AI agent. Pick a production,
press **Next**, and the AI agent receives the next beat: the scene, the stage
notes, and the script. Talk about it for as long as you like, then move on.
Your place is saved, so you can stop and pick up later.

This repository holds the React frontend. The API and server live in
[Watch-Party-Backend](https://github.com/TurnipHead2025/Watch-Party-Backend).

**Live app:** https://aiui-production-08c43790.up.railway.app

## Project history

- **Semester 2:** I built the AIUI chat as my final project.
- **Semester 4:** Watch Party has been my project all semester. I started with
  the core Java classes in my QAPs, turned them into a Spring Boot API for my
  midterm, and in this final sprint, I connected it to the AIUI as Watch Party
  mode, with per-profile saved places, instructor sign-in, and deployment.

## Two parts, one app

The frontend is one React app, **AIUI**, with two parts:

| Part | What it is |
|---|---|
| **AIUI chat** | The host app: sign in, chat with the AI agent, hear replies, attach photos |
| **Watch Party** | A mode that sits on top of the chat: pick a production and send it beat by beat |

Watch Party is optional. Turn it on with **Start Watch Party**; turn it off with
**X**, and the chat carries on as normal. Every beat goes into the same
conversation as regular chat, so the AI agent remembers watching it with you.

## AIUI chat

- **Passcode sign-in.** Each profile has its own chat history. **Sign out** is on
  the toolbar beside the camera button.
- **Chat with the AI agent.** Replies show `*actions*` in italics.
- **Text-to-speech.** Select the speaker button on a reply to hear it.
- **Photo attachments.** Use the camera button to attach an image.
- **Draft recovery.** An unsent message, or a reply still in progress, survives
  a page refresh.
- **Token counter.** Shows how many tokens the last reply used.

## Watch Party

- **Start Watch Party** beside the camera button opens a list of productions.
- Picking one closes the list and adds **Previous**, **Next**, and **X** to the
  toolbar, with your position, such as "Scene 1 · Beat 3".
- **Next** and **Previous** send a beat to the AI agent as a chat message: the
  scene and beat number, the stage notes, then the script.
- Your place is saved **only after the AI agent replies**, so a failed send never
  skips a beat.
- Each profile has its **own saved place** in each production. Reopening a
  production resumes where that profile left off.

Where the Watch Party code lives:

| File | What it does |
|---|---|
| `aiui/src/components/AttachmentBar.jsx` | Start, Previous, Next, and X controls beside the camera button |
| `aiui/src/pages/Chat.jsx` | The production picker, and sending beats through the chat |
| `aiui/src/utils/watchPartyApi.js` | Requests for productions and saved places |
| `aiui/src/utils/formatBeatMessage.js` | Turns a beat into the message the AI agent receives |

## How it connects

```text
AIUI (React)  ->  WPAserver (Flask)  ->  Spring Boot API  ->  MySQL
                         |
                         +-> AI agent model and text-to-speech
```

The browser only talks to **WPAserver**. WPAserver checks who is signed in,
sends chat messages to the AI agent, and forwards Watch Party requests to the
Spring Boot API with the signed-in profile.

In development, Vite forwards these paths to WPAserver at `http://localhost:5001`:

| Path | Used by | Purpose |
|---|---|---|
| `/auth/...` | Chat | Sign in, check the session, and sign out |
| `/chat`, `/history` | Chat and Watch Party | Send messages and load chat history |
| `/speak` | Chat | Text-to-speech audio |
| `/watch-party-api/...` | Watch Party | Productions and saved places |

Never put secrets in a `VITE_` variable; those values are bundled into the
browser app.

## Run it locally

1. Start the backend first (Spring Boot API on port 8080 and WPAserver on
   port 5001). See the backend repo's README.
2. Start the AIUI:

   ```powershell
   cd aiui
   npm ci
   npm run dev
   ```

3. Open `http://localhost:5174` and sign in with a passcode.

## Scripts and checks

Run these from the `aiui/` folder:

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server on port 5174 |
| `npm test -- --run` | Runs the unit and integration tests once (Vitest) |
| `npm run lint` | Checks the code (ESLint) |
| `npm run build` | Builds the production files into `dist/` |

GitHub Actions runs the tests, lint, and build on every pull request. The
**AIUI** check must pass before a pull request can be merged into `main`.

## Project layout

```text
aiui/src/
  App.jsx          Sign-in screen; shows Chat once signed in
  pages/Chat.jsx   The chat page, plus the Watch Party picker and beat sending
  components/      Message list, message box, toolbar (camera, Watch Party controls, Sign out), token counter
  utils/           Backend requests, chat-history helpers, and beat message formatting
  tests/           Vitest tests
```

## User stories (manual testing)

Each story lists the steps to test it by hand and what should happen.

### AIUI chat

**C1. Sign in with a passcode**
*As a user, I want to sign in with my passcode so that only I can see my chats and saved places.*

1. Open the AIUI.
2. Enter a wrong passcode and select **Sign in**.
   - **Expected:** "Incorrect passcode." appears, and the chat stays hidden.
3. Enter the correct passcode.
   - **Expected:** The chat opens with your earlier messages.
4. Refresh the page.
   - **Expected:** You stay signed in.

**C2. Sign out**
*As a user, I want to sign out so that nobody else can use my session.*

1. While signed in, select **Sign out** on the toolbar beside the camera button.
   - **Expected:** The sign-in screen returns.
2. Refresh the page.
   - **Expected:** The sign-in screen is still shown.

**C3. Chat with the AI agent**
*As a user, I want to send a message and get a reply.*

1. Type a message and select **Send**.
   - **Expected:** Your message appears, the token counter blinks while the AI agent
     thinks, then the reply appears.
2. Refresh the page.
   - **Expected:** Both messages are still there.

**C4. Keep a draft after refreshing**
*As a user, I don't want to lose what I was typing.*

1. Type a message but don't send it, then refresh the page.
   - **Expected:** The message box still contains your draft.

**C5. Hear a reply**
*As a user, I want to listen to the AI agent's replies.*

1. Select the speaker button on a reply.
   - **Expected:** The reply plays as audio, and the button changes to 🔇.
2. Select it again.
   - **Expected:** The audio stops.

### Watch Party

**W1. Start Watch Party and pick a production**
*As a viewer, I want to choose a production to watch.*

1. Select **Start Watch Party** beside the camera button.
   - **Expected:** A list of productions opens.
2. Select a production.
   - **Expected:** The list closes, and **Previous**, **Next**, and **X** appear beside
     the camera button.

**W2. Watch the next beat**
*As a viewer, I want to send the next beat so the AI agent and I can talk about it.*

1. With Watch Party on, select **Next**.
   - **Expected:** A message with the scene, beat number, stage notes, and script is
     sent, and the AI agent replies about it.
   - **Expected:** The toolbar shows the new position, such as "Scene 1 · Beat 1".
2. Select **Next** again.
   - **Expected:** The following beat is sent, crossing into the next scene when a
     scene ends.

**W3. Go back a beat**
*As a viewer, I want to revisit the previous beat.*

1. After sending at least two beats, select **Previous**.
   - **Expected:** The earlier beat is sent again, and the position moves back.
2. On the very first beat, select **Previous**.
   - **Expected:** A notice says there is no earlier beat, and nothing is sent.

**W4. Chat between beats, then turn Watch Party off**
*As a viewer, I want to talk freely and leave Watch Party when I'm done.*

1. With Watch Party on, type a normal message and select **Send**.
   - **Expected:** The AI agent replies, and the Watch Party position doesn't change.
2. Select **X**.
   - **Expected:** The Watch Party controls disappear, and normal chat keeps working.

**W5. Resume where I left off**
*As a viewer, I want Watch Party to remember my place.*

1. Send a few beats, then select **X**.
2. Select **Start Watch Party** and pick the same production.
   - **Expected:** The position shows the last beat you sent, not the beginning.

**W6. Separate saved places per person**
*As an instructor, I want my own saved place that doesn't change anyone else's.*

1. Sign in as one profile, open a production, and send three beats.
2. Sign out, sign in as a different profile, and open the same production.
   - **Expected:** This profile starts from the beginning.
3. Sign back in as the first profile.
   - **Expected:** That profile is still at the third beat.

## Deployment

The AIUI runs on [Railway](https://railway.com):
**https://aiui-production-08c43790.up.railway.app**

It's deployed as a static site. I didn't write a Dockerfile for it; Railway's
build tool, Railpack, packages it into a container automatically:

1. Railway builds only the `aiui/` folder (the service's **Root Directory**).
2. It runs `npm ci` and `npm run build`, which creates the files in
   `aiui/dist/`.
3. It serves `dist/` with **Caddy**, a small web server, using
   [`aiui/Caddyfile`](aiui/Caddyfile).

The Caddyfile does in production what `vite.config.js` does locally: it forwards
`/auth`, `/chat`, `/history`, `/speak`, and `/watch-party-api` to WPAserver.
Because the browser only talks to one address, the sign-in cookie works, and
WPAserver never needs a public address. It's reached over Railway's private
network.

| Railway setting | Value |
|---|---|
| Root Directory | `aiui` |
| Variable `WPASERVER_URL` | `http://${{WPAserver.RAILWAY_PRIVATE_DOMAIN}}:5001` |
| Public domain | Generated in **Settings → Networking**, port `8080` |

Merging into `main` redeploys automatically. The backend services are described
in the backend README.