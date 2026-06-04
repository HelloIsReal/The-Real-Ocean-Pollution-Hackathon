// Water Watch NZ — app.js

// ── State ─────────────────────────────────────────────────────────────────────

let allReports = [];       // full list fetched from the server
let activeFilter = 'All';  // currently selected filter type

// ── Data loading ──────────────────────────────────────────────────────────────

async function loadReports() {
  const res = await fetch('/api/reports');
  allReports = await res.json();
  renderDashboard(allReports);
  applyFilter();
}

// ── Filtering ─────────────────────────────────────────────────────────────────

function applyFilter() {
  const filtered = activeFilter === 'All'
    ? allReports
    : allReports.filter(r => r.type === activeFilter);
  renderReports(filtered);
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

function renderDashboard(reports) {
  // ── Total reports ──────────────────────────────────────────────────────────
  document.getElementById('stat-total').textContent = reports.length;

  // ── Most common pollution type ─────────────────────────────────────────────
  const typeCounts = reports.reduce((acc, r) => {
    if (r.type) acc[r.type] = (acc[r.type] || 0) + 1;
    return acc;
  }, {});

  const mostCommon = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0];
  document.getElementById('stat-common-type').textContent =
    mostCommon ? mostCommon[0] : '—';

  // ── Bar chart: reports per month ───────────────────────────────────────────
  const chart = document.getElementById('bar-chart');

  // Bucket reports by "YYYY-MM"
  const monthCounts = {};
  reports.forEach(r => {
    if (!r.date) return;
    const key = r.date.slice(0, 7); // "YYYY-MM"
    monthCounts[key] = (monthCounts[key] || 0) + 1;
  });

  const months = Object.keys(monthCounts).sort(); // ascending chronological order

  if (months.length === 0) {
    chart.innerHTML = '<p class="placeholder" id="chart-placeholder">No dated reports yet</p>';
    return;
  }

  const maxCount = Math.max(...Object.values(monthCounts));

  chart.innerHTML = months.map(key => {
    const count = monthCounts[key];
    const heightPct = Math.round((count / maxCount) * 100);
    // Format label: "Jan 2025"
    const [year, month] = key.split('-');
    const label = new Date(Number(year), Number(month) - 1, 1)
      .toLocaleDateString('en-NZ', { month: 'short', year: 'numeric' });

    return `
      <div class="bar-group">
        <span class="bar-count">${count}</span>
        <div class="bar" style="height: ${heightPct}%" title="${label}: ${count} report${count !== 1 ? 's' : ''}"></div>
        <span class="bar-label">${label}</span>
      </div>`;
  }).join('');
}

// ── Rendering ─────────────────────────────────────────────────────────────────

function renderReports(reports) {
  const list = document.getElementById('reports-list');
  if (reports.length === 0) {
    list.innerHTML = '<p class="placeholder">No reports yet — be the first to submit one!</p>';
    return;
  }

  // Show newest reports first
  const sorted = [...reports].reverse();

  list.innerHTML = sorted.map(r => {
    // Format date as a readable string if present
    const dateText = r.date
      ? new Date(r.date).toLocaleDateString('en-NZ', { day: 'numeric', month: 'long', year: 'numeric' })
      : 'Date unknown';

    // Map severity value to its CSS badge class
    const severityClass = {
      Low:    'badge-low',
      Medium: 'badge-medium',
      High:   'badge-high',
    }[r.severity] || 'badge-low';

    const severityLabel = r.severity ? escapeHtml(r.severity) : 'Unknown';

    return `
      <article class="report-card">
        <div class="report-card__header">
          <span class="report-card__location">📍 ${escapeHtml(r.location)}</span>
          <div class="report-card__badges">
            <span class="report-card__type">${escapeHtml(r.type)}</span>
            <span class="badge ${severityClass}">${severityLabel}</span>
          </div>
        </div>
        <p class="report-card__description">${escapeHtml(r.description)}</p>
        <p class="report-card__date">🗓 ${dateText}</p>
      </article>`;
  }).join('');
}

/** Prevent XSS by escaping user-supplied strings before inserting into HTML */
function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ── Filter buttons ────────────────────────────────────────────────────────────

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    // Update active state on buttons
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('filter-btn--active'));
    btn.classList.add('filter-btn--active');

    activeFilter = btn.dataset.filter;
    applyFilter();
  });
});

// ── Date restriction: current year only ──────────────────────────────────────

const dateInput = document.getElementById('date');
const currentYear = new Date().getFullYear();
dateInput.min = `${currentYear}-01-01`;
dateInput.max = `${currentYear}-12-31`;

// ── Location autocomplete (Nominatim, NZ only) ────────────────────────────────

const locationInput = document.getElementById('location');
const suggestionsList = document.getElementById('location-suggestions');

// Track whether the user picked a suggestion (vs free-typed)
let locationConfirmed = false;
let debounceTimer = null;

locationInput.addEventListener('input', () => {
  locationConfirmed = false;
  updateSubmitButton();

  const query = locationInput.value.trim();
  clearTimeout(debounceTimer);

  if (query.length < 3) {
    hideSuggestions();
    return;
  }

  // Wait 300ms after the user stops typing before hitting the API
  debounceTimer = setTimeout(() => fetchSuggestions(query), 300);
});

async function fetchSuggestions(query) {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=nz&limit=6&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { 'Accept-Language': 'en', 'User-Agent': 'WaterWatchNZ/1.0' }
    });
    const results = await res.json();
    showSuggestions(results);
  } catch {
    hideSuggestions();
  }
}

function showSuggestions(results) {
  suggestionsList.innerHTML = '';

  if (results.length === 0) {
    hideSuggestions();
    return;
  }

  results.forEach(place => {
    const li = document.createElement('li');
    li.className = 'suggestion-item';
    // Use the short display_name up to the first comma as the label
    li.textContent = place.display_name;
    li.addEventListener('mousedown', (e) => {
      // mousedown fires before blur, so we can set the value before the list hides
      e.preventDefault();
      locationInput.value = place.display_name;
      locationConfirmed = true;
      hideSuggestions();
      updateSubmitButton();
    });
    suggestionsList.appendChild(li);
  });

  suggestionsList.hidden = false;
}

function hideSuggestions() {
  suggestionsList.hidden = true;
  suggestionsList.innerHTML = '';
}

// Hide suggestions when the user clicks away
locationInput.addEventListener('blur', hideSuggestions);

// ── Submit button: greyed out until all fields filled ─────────────────────────

const form = document.getElementById('report-form');
const submitBtn = form.querySelector('button[type="submit"]');
const formError = document.getElementById('form-error');

// Fields that must have a value before submit is enabled
const requiredFields = [
  document.getElementById('location'),
  document.getElementById('type'),
  document.getElementById('description'),
  document.getElementById('severity'),
  document.getElementById('date'),
];

function updateSubmitButton() {
  const allFilled = requiredFields.every(f => f.value.trim() !== '');
  submitBtn.disabled = !allFilled;
}

// Listen for changes on all required fields
requiredFields.forEach(field => {
  field.addEventListener('input', updateSubmitButton);
  field.addEventListener('change', updateSubmitButton);
});

// Initialise as disabled
updateSubmitButton();

// ── Report form submission ────────────────────────────────────────────────────

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  // Hide any previous error
  formError.hidden = true;
  formError.textContent = '';

  const data = {
    location:    form.location.value.trim(),
    type:        form.type.value,
    description: form.description.value.trim(),
    date:        form.date.value,
    severity:    form.severity.value,
  };

  try {
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      throw new Error(`Server error: ${res.status}`);
    }

    form.reset();
    locationConfirmed = false;
    updateSubmitButton();
    await loadReports(); // refresh the list so the new report appears
  } catch (err) {
    formError.textContent = `Failed to submit report: ${err.message}`;
    formError.hidden = false;
  }
});

loadReports();
