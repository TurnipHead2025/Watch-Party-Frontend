# Watch Party UI

This is the standalone React app for Watch Party. It does not replace the
Ghost chat UI in `frontend/`.

## Run locally

Start the Spring Boot API and MySQL database from the repository root:

```powershell
mvn spring-boot:run
```

If no production has been imported into your database yet, import one from the
repository root (see the main README for the folder layout):

```powershell
Invoke-RestMethod -Method Post -Uri "http://localhost:8080/imports/Your_Production"
```

For the AI agent connection, start WPAserver in a second terminal:

```powershell
cd backend
python WPAserver.py
```

Then start the Watch Party UI in another terminal:

```powershell
cd watch-party-ui
npm ci
npm run dev
```

Open `http://localhost:5175`. The Vite development server proxies Watch Party
API requests through WPAserver at `http://localhost:5001` (which forwards them
to Spring as your signed-in profile) and Ghost chat requests (`/ghost`) to
`http://localhost:5001`. Sign in with a passcode configured in WPAserver
(see the backend README). On `localhost`, signing in here or in the AIUI signs
you in to both. The AI agent connection lives in
`src/companions/chatConnector.js`. The app uses the connector selected in
`src/companions/index.js`, keeping agent-specific details out of the
Watch Party screens.

Opening a production resumes its saved position but does not send anything.
Previous and Next ask the connector to send a candidate beat; the API records
that beat only after the AI agent returns a successful response. Chat turns
do not change the saved beat. Ghost's chat history is shared with the AIUI
and across productions; the Watch Party position is saved separately for each
profile and production.
