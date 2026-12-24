# QuickOps Request Queue

Create and filter operations requests, check agent capacity, and run assignment. Requests that cannot be assigned stay in the queue with a reason.

## Setup

Use Node.js 22.18 or later within the Node 22 release line. The project pins Node 22.24.0 in `.nvmrc`.

The app uses Next.js 16, React 19, TypeScript, SQLite via better-sqlite3, and Zod.

```sh
nvm use
npm ci
npm run dev
```

Open [the local dashboard](http://localhost:3000). For production mode, run `npm run build` followed by `npm start`.

The first database-backed request opens `data/queue.db`. To review a fresh queue, point `DATABASE_PATH` at a new file, such as `DATABASE_PATH=/tmp/quickops-review.db npm run dev`.

## Verification commands

```sh
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
```

The browser suite uses a separate Next.js dev output directory, a loopback server on port 3187, and a disposable database. Set `QUICKOPS_SCREENSHOTS=1` before running it to refresh both screenshots. The backend suite uses in-memory or temporary SQLite databases.

## API

| Route | Response |
| --- | --- |
| `GET /api/agents` | Agent array with IDs, names, skills, and capacity in points |
| `GET /api/requests` | Request array ordered by priority, timestamp, and ID |
| `POST /api/requests` | HTTP 201 with the persisted request |
| `POST /api/assignments/run` | Newly assigned count and the IDs and reasons of requests still unassigned |

Example body for `POST /api/requests`:

```json
{"title":"Check API metrics","priority":1,"skill":"api","effortPoints":1}
```

Example HTTP 201 response:

```json
{
  "id":"9f88dc4c-8fd4-4c68-991a-a820a66026f6",
  "title":"Check API metrics",
  "priority":1,
  "skill":"api",
  "effortPoints":1,
  "createdAt":"2026-12-24T10:30:00.000Z",
  "assignedAgentId":null,
  "unassignedReason":null
}
```

Malformed JSON and validation errors return HTTP 400. Field errors appear under `fieldErrors`, for example `{"error":"Check the request fields and try again.","fieldErrors":{"priority":["Priority must be 1, 2 or 3."]}}`. The server generates the ID and timestamp and discards client-supplied assignment fields. Database errors return HTTP 500 with a public message. Database GET routes run at request time and send `Cache-Control: no-store`.

Response from the first assignment run on the supplied seed:

```json
{
  "newlyAssigned":6,
  "unassignedIds":["R105","R106","R108"],
  "remaining":[
    {"id":"R105","reason":"no_matching_skill"},
    {"id":"R106","reason":"no_capacity"},
    {"id":"R108","reason":"no_capacity"}
  ]
}
```

## Design Notes

- **Data model.** Agents store a JSON skill array and an integer point budget. Requests store priority, skill, effort, UTC timestamp, nullable agent foreign key, and nullable reason. A queue index supports the unassigned scan and lookups by agent. Remaining capacity is derived from persisted assigned effort.
- **Assignment.** `BEGIN IMMEDIATE` obtains the SQLite write reservation before reading the queue or capacity. The operation subtracts effort from all existing assignments, then scans unassigned requests by priority, UTC timestamp, and ID. It picks the skilled agent with the greatest capacity after accepting the request, preferring the lowest agent ID on a tie. Each choice reduces capacity for subsequent requests. Assignments and reasons commit together. SQLite WAL and a five-second busy timeout support concurrent local access.
- **Initialization.** The Node.js server opens SQLite lazily. Schema creation, first import from `data/seed.json`, and the seed marker are transactional. Later starts reuse the persisted rows. The database GET handlers wait for an incoming request before opening SQLite.
- **Assumptions and limitations.** Existing assignments consume capacity indefinitely because the assessment defines no completion or reassignment workflow. A request starts with a null reason until it is evaluated. The app is intended for local use without authentication, and the dashboard refreshes after its own actions or a page reload. The queue loads all rows at once.
- **Future improvement.** Add cursor pagination by priority, timestamp, and request ID so historical requests can grow without requiring the dashboard to load the entire queue.

### Verified seed outcome

An earlier trace listed R109 among the unassigned requests. The integration test against the original seed confirms that R109 goes to Dev and R106 lacks capacity. The first run assigns six requests in this order.

| Order | Request | Result |
| --- | --- | --- |
| 1 | R101 | Dev, 5 → 2 points |
| 2 | R103 | Mira, 3 → 1 point |
| 3 | R105 | No agent has the security skill |
| 4 | R102 | Anika, 4 → 2 points |
| 5 | R106 | API requires 3 points and both Anika and Dev have 2 |
| 6 | R107 | Anika, 2 → 0 points |
| 7 | R108 | Data requires 3 points. Dev has 2 and Mira has 1 |
| 8 | R104 | Dev, 2 → 1 point |
| 9 | R109 | Dev, 1 → 0 points. Mira also has 1, so lower agent ID A2 wins |

The final remaining capacity is one point with Mira. The second run assigns zero and preserves every stored assignment and reason.

## Screenshots

- [Desktop queue after the fWhat irst assignment run](screenshots/queue-desktop.png)
- [Mobile queue at 390px](screenshots/queue-mobile.png)

## Verification results

- Clean source copy installed successfully with `npm ci`. ESLint, strict TypeScript checking, and the optimized production build passed. The build did not create its configured SQLite file.
- Vitest passed 22 tests across three files, including the full seed trace, validation, SQLite reopening, and idempotent reruns.
- Playwright passed two Chromium scenarios covering queue loading, first and second runs, filters, form validation and creation, malformed and invalid API requests, and layout at desktop, 820px, and 390px widths.
- Two simultaneous assignment requests to separate production server processes sharing the same isolated SQLite database assigned six and zero requests. Assigned effort stayed within each agent's capacity.
- After both production server processes stopped, a fresh process reopened the same database. All ten requests, including a newly created request and its assignment, matched the pre-restart records. The database still contained three agents and nine seed requests.

The concurrent-process and production restart checks were run separately from the automated suites.

**Candidate's reported time spent** — 3 hours.
