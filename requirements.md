# Water Watch NZ — Requirements

Your team is building a pollution reporting tool for beaches and rivers across Aotearoa.
People can submit reports, view what others have reported, and filter by type or severity.

## What's already built
- Express server running at `localhost:3000`
- Basic page with title and placeholder sections
- API endpoints: `GET /api/reports` and `POST /api/reports`

## Your TODOs

Pick one TODO at a time. Read it, then go to the website for the matching prompt to paste into Kiro.
Website: **uncommonengineer.com/hackathon/prompts** → 🌊 Ocean Pollution section

---

### TODO 1 — Report form
Add a form so users can submit a pollution report with:
- Location name (text input)
- Pollution type (dropdown: Plastic / Sewage / Chemical / Other)
- Description (text area)
- Date (date input)

When submitted, the form should POST to `/api/reports` and refresh the list.

---

### TODO 2 — Reports list
Display all reports from `GET /api/reports` as cards below the form.
Each card should show: location, pollution type, description, and date.

---

### TODO 3 — Severity rating
Add a severity field to the form (Low / Medium / High).
Show a colour-coded badge on each card:
- Low → green badge
- Medium → orange badge
- High → red badge

CSS classes `.badge-low`, `.badge-medium`, `.badge-high` are already in `style.css`.

---

### TODO 4 — Filter by type
Add filter buttons (All / Plastic / Sewage / Chemical / Other) above the reports list.
Clicking a filter shows only matching reports — no page reload needed.

---

### TODO 5 (Stretch) — Dashboard
Add a stats section at the top showing:
- Total reports submitted
- Most common pollution type
- Bar chart of reports by month (you can use simple HTML/CSS bars)

---

## Tips
- All data is stored in memory — if you restart the server, reports reset. That's expected.
- `app.js` already fetches reports on load. Build on what's there.
- CSS classes for badges and cards are already in `style.css` — use them.
