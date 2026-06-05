// Water Watch NZ — app.js

// ── Bubble background ─────────────────────────────────────────────────────────

(function initBubbles() {
  const canvas = document.getElementById('bubble-canvas');
  if (!canvas) return;

  const BUBBLE_COUNT = 60;

  // Each bubble gets a random size, horizontal position, duration and delay
  const bubbles = Array.from({ length: BUBBLE_COUNT }, () => {
    const size  = 6 + Math.random() * 48;   // 6px–54px diameter
    const left  = Math.random() * 100;       // 0%–100% across the page
    const dur   = 8 + Math.random() * 18;   // 8s–26s per cycle
    const delay = -(Math.random() * dur);    // start mid-cycle so they're already visible

    const el = document.createElement('div');
    el.className = 'bubble';
    el.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${left}%;
      animation-duration: ${dur}s;
      animation-delay: ${delay}s;
    `;
    canvas.appendChild(el);

    // Store the bubble's own parallax factor — bigger = closer = faster scroll up
    const factor = 0.12 + (size / 54) * 0.32;  // range: 0.12–0.44
    return { el, factor };
  });

  // Add ripple rings at staggered positions
  const RIPPLE_COUNT = 7;
  for (let i = 0; i < RIPPLE_COUNT; i++) {
    const w    = 100 + i * 70;
    const h    = 24 + i * 10;
    const top  = 10 + i * 13;
    const left = 4  + i * 14;
    const dur  = 3.5 + i * 1.4;

    const ring = document.createElement('div');
    ring.className = 'water-ripple';
    ring.style.cssText = `
      width: ${w}px;
      height: ${h}px;
      top: ${top}%;
      left: ${left}%;
      animation-duration: ${dur}s;
      animation-delay: ${-i * 0.7}s;
    `;
    canvas.appendChild(ring);
  }

  // ── Directional parallax on scroll ───────────────────────────────────────
  // Scrolling DOWN pushes bubbles up quickly (feels like rising through water).
  // Scrolling UP pulls them back down at half the speed (lazy drift back).
  let lastScrollY  = window.scrollY;
  let bubbleOffset = 0;   // accumulated pixel offset applied to all bubbles
  let ticking      = false;

  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const scrollY = window.scrollY;
      const delta   = scrollY - lastScrollY;

      // Scroll DOWN → fast upward push; scroll UP → slow drift back
      const speed = delta > 0 ? 1.4 : 0.45;
      bubbleOffset += delta * speed;
      lastScrollY   = scrollY;

      bubbles.forEach(({ el, factor }) => {
        el.style.transform = `translateY(${-bubbleOffset * factor}px)`;
      });

      ticking = false;
    });
  });
})();

// ── State ─────────────────────────────────────────────────────────────────────

let allReports = [];       // full list fetched from the server
let activeFilter = 'All';  // currently selected filter type

// ── Map state ─────────────────────────────────────────────────────────────────

let map = null;           // Leaflet map instance (created once)
let mapMarkers = [];      // track all markers so we can clear them on re-render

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
    renderMap(reports);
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

  renderMap(reports);
}

// ── Map ───────────────────────────────────────────────────────────────────────

// Colour each marker by severity
const SEVERITY_COLOURS = {
  Low:    '#2ecc71',  // green
  Medium: '#f39c12',  // amber
  High:   '#e74c3c',  // red
};

function makeDotIcon(colour) {
  // A small coloured circle using a data URI SVG — no external images needed
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20">
    <circle cx="10" cy="10" r="8" fill="${colour}" stroke="white" stroke-width="2"/>
  </svg>`;
  return L.divIcon({
    className: '',
    html: `<div style="width:20px;height:20px">${svg}</div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -12],
  });
}

function renderMap(reports) {
  // Initialise the map once, centred on New Zealand
  if (!map) {
    map = L.map('report-map', {
      center: [-41.0, 174.0], // geographic centre of NZ
      zoom: 5,
    });

    // OpenStreetMap tiles — free, no API key
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
  }

  // Remove old markers
  mapMarkers.forEach(m => m.remove());
  mapMarkers = [];

  // Add a marker for every report that has coordinates
  reports.forEach(r => {
    if (!r.lat || !r.lon) return;

    const colour = SEVERITY_COLOURS[r.severity] || '#0077b6';
    const icon = makeDotIcon(colour);

    const dateText = r.date
      ? new Date(r.date).toLocaleDateString('en-NZ', { day: 'numeric', month: 'long', year: 'numeric' })
      : 'Date unknown';

    const popupHtml = `
      <div class="map-popup">
        <strong>📍 ${escapeHtml(r.location)}</strong><br/>
        <span class="map-popup__type">${escapeHtml(r.type)}</span>
        · <span style="color:${colour};font-weight:700">${escapeHtml(r.severity || 'Unknown')}</span><br/>
        <p>${escapeHtml(r.description)}</p>
        <small>🗓 ${dateText}</small>
      </div>`;

    const marker = L.marker([r.lat, r.lon], { icon })
      .bindPopup(popupHtml)
      .addTo(map);

    mapMarkers.push(marker);
  });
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

    // Reporter info — only show if at least one field was provided
    const hasReporter = r.reporterName || r.reporterEmail || r.reporterPhone;
    const reporterHtml = hasReporter ? `
      <p class="report-card__reporter">
        Reported by: ${r.reporterName ? escapeHtml(r.reporterName) : 'Anonymous'}
        ${r.reporterEmail ? `· <a href="mailto:${escapeHtml(r.reporterEmail)}">${escapeHtml(r.reporterEmail)}</a>` : ''}
        ${r.reporterPhone ? `· ${escapeHtml(r.reporterPhone)}` : ''}
      </p>` : '';

    // Verifications
    const verifyCount = r.verifyCount || 0;

    // Resolution
    const resolveCount = r.resolveCount || 0;
    const resolved = r.resolved || false;
    const resolveProgressText = resolved
      ? 'Confirmed cleaned up by the community ✔'
      : `${resolveCount} / 5 people have marked this as resolved`;
    const resolveButtonHtml = resolved
      ? ''
      : `<button type="button" class="resolve-btn" data-id="${r.id}">✔ Mark as resolved</button>`;

    // Completed card gets a special class
    const cardClass = resolved ? 'report-card report-card--resolved' : 'report-card';

    // Comments
    const comments = r.comments || [];
    const commentsHtml = comments.length > 0
      ? comments.map(c => `
          <li class="comment-item">
            <span class="comment-text">${escapeHtml(c.text)}</span>
          </li>`).join('')
      : '<li class="comment-item comment-item--empty">No comments yet.</li>';

    return `
      <article class="${cardClass}" data-id="${r.id}">
        <div class="report-card__header">
          <span class="report-card__location">📍 ${escapeHtml(r.location)}</span>
          <div class="report-card__badges">
            <span class="report-card__type">${escapeHtml(r.type)}</span>
            <span class="badge ${severityClass}">${severityLabel}</span>
            ${resolved ? '<span class="resolved-badge">✅ Resolved</span>' : ''}
          </div>
        </div>
        <p class="report-card__description">${escapeHtml(r.description)}</p>
        <p class="report-card__date">🗓 ${dateText}</p>
        ${reporterHtml}

        <div class="report-card__verify">
          <label class="verify-label">
            <input type="checkbox" class="verify-checkbox" data-id="${r.id}" />
            ✅ I've seen this too
          </label>
          <span class="verify-count">${verifyCount} ${verifyCount === 1 ? 'person has' : 'people have'} verified this</span>
        </div>

        <div class="report-card__resolve">
          <span class="resolve-progress">${resolveProgressText}</span>
          ${resolveButtonHtml}
        </div>

        <div class="report-card__comments">
          <h4 class="comments-heading">Comments</h4>
          <ul class="comments-list">${commentsHtml}</ul>
          <div class="comment-form">
            <input type="text" class="comment-input" data-id="${r.id}" placeholder="Add a comment…" maxlength="300" />
            <button type="button" class="comment-submit" data-id="${r.id}">Post</button>
          </div>
        </div>
      </article>`;
  }).join('');

  // Attach resolve button listeners
  list.querySelectorAll('.resolve-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      try {
        await fetch(`/api/reports/${id}/resolve`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        await loadReports();
      } catch {
        // silently ignore network errors
      }
    });
  });

  // Attach verify checkbox listeners
  list.querySelectorAll('.verify-checkbox').forEach(checkbox => {
    checkbox.addEventListener('change', async () => {
      const id = checkbox.dataset.id;
      const delta = checkbox.checked ? 1 : -1;
      try {
        await fetch(`/api/reports/${id}/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ delta }),
        });
        await loadReports();
      } catch {
        checkbox.checked = !checkbox.checked; // revert on failure
      }
    });
  });

  // Attach comment submit listeners
  list.querySelectorAll('.comment-submit').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      const input = list.querySelector(`.comment-input[data-id="${id}"]`);
      const text = input.value.trim();
      if (!text) return;

      try {
        await fetch(`/api/reports/${id}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        });
        input.value = '';
        await loadReports();
      } catch {
        // silently ignore network errors on comments
      }
    });
  });

  // Also allow pressing Enter to submit a comment
  list.querySelectorAll('.comment-input').forEach(input => {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        list.querySelector(`.comment-submit[data-id="${input.dataset.id}"]`).click();
      }
    });
  });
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
let selectedLat = null;
let selectedLon = null;
let debounceTimer = null;

locationInput.addEventListener('input', () => {
  locationConfirmed = false;
  selectedLat = null;
  selectedLon = null;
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
      selectedLat = parseFloat(place.lat);
      selectedLon = parseFloat(place.lon);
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
  document.getElementById('reporter-name'),
  document.getElementById('reporter-email'),
  document.getElementById('reporter-phone'),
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
    location:      form.location.value.trim(),
    type:          form.type.value,
    description:   form.description.value.trim(),
    date:          form.date.value,
    severity:      form.severity.value,
    reporterName:  form.reporterName.value.trim(),
    reporterEmail: form.reporterEmail.value.trim(),
    reporterPhone: form.reporterPhone.value.trim(),
    lat:           selectedLat,
    lon:           selectedLon,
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
    selectedLat = null;
    selectedLon = null;
    updateSubmitButton();
    await loadReports(); // refresh the list so the new report appears
  } catch (err) {
    formError.textContent = `Failed to submit report: ${err.message}`;
    formError.hidden = false;
  }
});

loadReports();
