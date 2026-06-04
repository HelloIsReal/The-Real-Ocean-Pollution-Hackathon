# Tech Stack — Constraints and Conventions

## Stack
- **Server**: Node.js with Express (`server.js`)
- **Frontend**: Vanilla HTML, CSS, JavaScript — NO React, Vue, or other frameworks
- **Data**: In-memory array on the server — NO database, NO localStorage persistence
- **Styling**: Plain CSS in `public/style.css` — NO Tailwind, Bootstrap, or CSS-in-JS

## Hard constraints
- Must run with `npm install && npm start` and open at `http://localhost:3000`
- No API keys, no environment variables, no Docker
- No external CDN dependencies (students may have limited internet)
- Keep JavaScript simple — use `fetch`, `document.getElementById`, basic DOM manipulation

## File locations
- Server code → `server.js`
- HTML page → `public/index.html`
- Styles → `public/style.css`
- Client JS → `public/app.js`

## API pattern
All data endpoints follow `/api/<resource>`:
- `GET /api/reports` — returns array of all reports
- `POST /api/reports` — creates a new report, returns the created object

When adding new features, follow this same pattern.

## Code style
- Short functions, clear variable names
- No TypeScript, no build steps
- Comments only where the logic isn't obvious
