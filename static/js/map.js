/* ================================================================
   map.js — Leaflet.js Map for Ocean Hazard Platform
   Powered by OpenStreetMap (no API key required)
   ================================================================ */

// ── Hazard type → colour & emoji ─────────────────────────────────
const HAZARD_CONFIG = {
  'Oil Spill':   { color: '#ff3860', glow: '#ff386080', emoji: '🛢' },
  'Flood':       { color: '#00e5ff', glow: '#00e5ff80', emoji: '💧' },
  'Cyclone':     { color: '#ff8c00', glow: '#ff8c0080', emoji: '🌀' },
  'Pollution':   { color: '#ffe600', glow: '#ffe60080', emoji: '🗑' },
  'Tsunami':     { color: '#ff3860', glow: '#ff386080', emoji: '🌊' },
  'Storm Surge': { color: '#ff8c00', glow: '#ff8c0080', emoji: '⛈' },
  'Rogue Wave':  { color: '#00ffc8', glow: '#00ffc880', emoji: '〰' },
  'default':     { color: '#00e5ff', glow: '#00e5ff80', emoji: '⚠' },
};

// ── Demo markers (shown even without submitted reports) ───────────
const DEMO_MARKERS = [
  {
    lat: 13.0827, lng: 80.2707,
    type: 'Oil Spill',
    location: 'Chennai Coast',
    description: 'Hazard reported here — large oil slick detected near shore.',
    time: '10:30 AM',
  },
  {
    lat: 13.1900, lng: 80.2950,
    type: 'Pollution',
    location: 'Marina Beach',
    description: 'Heavy plastic waste accumulation on the beach.',
    time: '11:15 AM',
  },
  {
    lat: 13.2200, lng: 80.3200,
    type: 'Flood',
    location: 'Ennore',
    description: 'Flood warning — low-lying coastal areas at risk.',
    time: '12:00 PM',
  },
];

// ── Map & marker layer ────────────────────────────────────────────
let map;
let markerLayer;

// ── Initialise the Leaflet map ────────────────────────────────────
// NOTE: Scripts load at the bottom of <body>, so the DOM is already
// ready — we call initMap() directly instead of waiting for DOMContentLoaded.
function initMap() {
  if (!document.getElementById('leafletMap')) return; // not on this page

  map = L.map('leafletMap', {
    center: [13.0827, 80.2707], // Chennai, India
    zoom: 7,
    zoomControl: true,       // keeps the +/- buttons visible
    scrollWheelZoom: false,  // disables scroll wheel zoom
  });

  // CartoDB Voyager tiles — bright, colourful, free, no API key required
  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors ' +
      '&copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 19,
  }).addTo(map);

  // Layer group so markers can be cleared and reloaded
  markerLayer = L.layerGroup().addTo(map);

  // Load demo markers
  DEMO_MARKERS.forEach(m => addHazardMarker(m));

  // Load live reports from Flask API
  loadHazardReports();
}

// Call immediately — DOM is already loaded when this script runs
initMap();

// ── Build a custom divIcon pin ────────────────────────────────────
function makeHazardIcon(type) {
  const cfg = HAZARD_CONFIG[type] || HAZARD_CONFIG['default'];
  return L.divIcon({
    className: '',
    html: `<div class="hazard-pin"
              style="background:${cfg.color};box-shadow:0 0 16px ${cfg.glow}">
              ${cfg.emoji}
           </div>`,
    iconSize:    [36, 36],
    iconAnchor:  [18, 18],
    popupAnchor: [0, -22],
  });
}

// ── Add one marker to the map ─────────────────────────────────────
function addHazardMarker(report) {
  if (!report.lat || !report.lng) return;

  const cfg = HAZARD_CONFIG[report.type] || HAZARD_CONFIG['default'];

  const popupHtml = `
    <span class="popup-type">${cfg.emoji} &nbsp;${report.type}</span>
    <span class="popup-loc">📍 ${report.location}</span><br>
    ${report.description || ''}
    <br><span class="popup-time">🕐 ${report.time || ''}</span>
  `;

  L.marker([report.lat, report.lng], { icon: makeHazardIcon(report.type) })
    .addTo(markerLayer)
    .bindPopup(popupHtml);
}

// ── Fetch live reports from Flask API ────────────────────────────
// Reports submitted via "Report Hazard" will appear here once
// lat/lng fields are added to the report form.
function loadHazardReports() {
  fetch('/api/reports')
    .then(r => r.json())
    .then(reports => {
      reports.forEach(r => {
        if (r.lat && r.lng) addHazardMarker(r);
      });
    })
    .catch(err => console.warn('Live reports not loaded:', err));
}

// ── Refresh all markers ───────────────────────────────────────────
function refreshMarkers() {
  if (!markerLayer) return;
  markerLayer.clearLayers();
  DEMO_MARKERS.forEach(m => addHazardMarker(m));
  loadHazardReports();
}

// ── Map navigation helpers (called by buttons in live_map.html) ───
function centreChennai() {
  if (map) map.setView([13.0827, 80.2707], 9);
}
function centreIndia() {
  if (map) map.setView([20.5937, 78.9629], 5);
}
function centreOcean() {
  if (map) map.setView([10.0, 75.0], 4);
}
