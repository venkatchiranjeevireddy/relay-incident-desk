# Relay

A small incident desk for on-call handoffs. When checkout starts timing out ten minutes before a shift change, the next responder needs the impact, the current owner and a record of what the team has already tried. Relay puts those details in one timeline and turns it into a plain-text handoff.

![Incident desk showing the last 24 hours and five active incidents](docs/desk.png)

[Open the timeline](docs/handoff.png) · [See the mobile view](docs/mobile.png)

## Run locally

Use Node.js 22.12+ with npm and either Docker Compose or a local MongoDB server. Run these commands in the project root. Skip the first command if MongoDB already listens on port 27017.

~~~sh
docker compose up -d
npm ci
npm run build
npm run seed
npm start
~~~

Open [Relay](http://127.0.0.1:3000). The optional seed inserts twelve fictional incidents only when the collection is empty. Rebuild after changing React code. Restart Node after changing server code. Stop the app with Ctrl+C and the container with `docker compose stop`.

The server reads `MONGODB_URI` from the shell, defaulting to `mongodb://127.0.0.1:27017/relay`. Include a database name if you override it. Set the same value before seeding and starting. Use `PORT` to change the HTTP port. Keep credentials out of Git.

## Try a handoff

1. Open **New incident** and enter the affected service, impact and owner. Choose P1 for critical, P2 for major or P3 for minor.
2. Find it by service name or owner. **Services** filters the complete history down to one service.
3. Change the owner and move from Investigating to Identified. Record the suspected cause. Move to Monitoring after mitigation, then Resolved once recovery is confirmed.
4. Select **Copy handoff** to copy the timeline with UTC timestamps. The desk shows local time. If clipboard access fails, select the text in the drawer.
5. To reproduce a conflict, open the same active incident in two tabs before saving either one. Save a change in each. The second tab should show a warning and refresh the timeline. Review the latest owner and status before retrying.

## At shift change

- Open **Shift report** to review all active incidents in priority order, followed by incidents resolved in the past 24 hours. Download a timestamped text file with the original impact and latest note for each incident. The report is a snapshot across all services, independent of list filters.
- Use **awaiting update** to find active incidents that have gone at least 60 minutes without a note. Posting an update resets the clock.
- Hover over the chart, drag on a phone or use the arrow keys to inspect the active count at a specific minute. Home and End jump to the edges of the window.

## How it works

React renders the desk and drawer. Vite builds the browser bundle. One Express process serves the bundle and the JSON API on the same origin. The official Node.js MongoDB driver stores each incident and its ordered events in one document.

| Request | Result |
| --- | --- |
| GET /api/incidents | Newest reports first, refreshed every 15 seconds |
| POST /api/incidents | Creates a report from title, service, priority, owner and note. Returns 201 and version 1 |
| POST /api/incidents/:id/events | Accepts owner, status, note and the version originally opened. Returns the updated document |

The API checks trimmed lengths, priority, IDs and allowed transitions. Responders can add a note at the current stage or go back if a fix fails. Advancing skips no stages. Resolution locks the record. Invalid input returns 400, missing incidents 404 and stale edits 409.

The update query matches both ID and version. MongoDB appends the event, updates the current fields and increments the version in a single write. A second writer with the old version cannot overwrite the first. Keeping events together avoids a separate transaction for this workload.

The chart measures concurrent incidents across all services. It counts reports already open at the start of the window, then applies one grouped change per timestamp. It uses actual opening and resolution times. Search and priority filters affect the list only.

## Verification

Start MongoDB first. The tests create and drop uniquely named databases with a relay_test_ prefix. Use a disposable local instance. A separate test server can be selected via TEST_MONGODB_URI.

~~~sh
npm run build
npm test
npx playwright install chromium
npm run test:ui
~~~

The Node tests exercise the chart boundaries, API validation, simultaneous writes, readback and terminal state. Playwright starts a temporary Express server per test and checks chart navigation, downloaded report contents, creation, filtering, reassignment, resolution, reload and clipboard contents at 1360 and 390 pixels. Set CHROMIUM_PATH to use an existing Chromium executable.

Verified with Node 24, MongoDB 6.0.20 and headless Chromium. The Compose file selects MongoDB 7. The Compose environment itself was not tested here.

## Scope

This is a local, single-team demo. Owner names are free text. There is no authentication or access control. Keep it on loopback and use sample data. The list retrieves complete histories, so large deployments would need pagination, separate event retention and server-side aggregation. Reports are entered manually. The chart does not probe infrastructure.

## Development tools

Codex assisted with implementation, test creation and debugging. Two issues found during verification were an unavailable font stylesheet and a browser test that could not locate the status dropdown. The build now imports the packaged weight stylesheet and the test finds the dropdown by accessible role.

**Code0 review pending.** The [Code0 extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) is recommended in the VS Code workspace. No Code0 sessions have been recorded for this version.
