/* ================================================================
   firebase-client.js
   Firebase Client SDK — Realtime DB listener + FCM token registration
   ================================================================

   SETUP: Replace the config values below with YOUR Firebase project values
   Firebase Console → Project Settings → Your apps → SDK setup and configuration
   Also replace VAPID_KEY with your Web Push certificate key:
   Firebase Console → Project Settings → Cloud Messaging → Web Push certificates
   ================================================================ */

// ── Firebase config — REPLACE WITH YOUR VALUES ───────────────────
const FIREBASE_CONFIG = {
  apiKey:            "AIzaSyDLcrUjNlYLbrRygrm-7OLv_XhUIVHZ8Hs",
  authDomain:        "ocean-hazard-platform-9be91.firebaseapp.com",
  databaseURL:       "https://ocean-hazard-platform-9be91-default-rtdb.firebaseio.com",
  projectId:         "ocean-hazard-platform-9be91",
  storageBucket:     "ocean-hazard-platform-9be91.firebasestorage.app",
  messagingSenderId: "1006102162469",
  appId:             "1:1006102162469:web:04612e6faaa36a5301a3cc",
  measurementId:     "G-ZM9QQVTS6H",
};

// ── VAPID key for Web Push — REPLACE WITH YOUR KEY ────────────────
const VAPID_KEY = "YOUR_VAPID_KEY";

// ── Check if Firebase config has been filled in ───────────────────
const FIREBASE_CONFIGURED = !FIREBASE_CONFIG.apiKey.startsWith("YOUR_");

if (!FIREBASE_CONFIGURED) {
  console.warn("[Firebase] Not configured yet. Fill in FIREBASE_CONFIG in firebase-client.js");
}

// ── Initialise Firebase only if configured ────────────────────────
let app, database, messaging;

if (FIREBASE_CONFIGURED) {
  try {
    app      = firebase.initializeApp(FIREBASE_CONFIG);
    database = firebase.database();
    messaging = firebase.messaging();
    console.log("[Firebase] ✅ Client SDK ready.");
    initFirebaseFeatures();
  } catch (e) {
    console.warn("[Firebase] Init error:", e.message);
  }
}

// ── Register service worker + get FCM token ───────────────────────
async function initFirebaseFeatures() {
  // 1. Register service worker
  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('/firebase-messaging-sw.js');
      console.log("[Firebase] Service worker registered.");
    } catch (e) {
      console.warn("[Firebase] SW registration failed:", e);
      return;
    }
  }

  // 2. If current user is Authority → request notification permission + get FCM token
  const roleEl = document.getElementById('user-role-meta');
  const role   = roleEl ? roleEl.dataset.role : null;

  if (role !== 'authority') return;

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.warn("[Firebase] Notification permission denied.");
      return;
    }

    const token = await messaging.getToken({ vapidKey: VAPID_KEY });
    if (token) {
      console.log("[Firebase] FCM token obtained:", token.substring(0, 20) + "…");
      // Send token to Flask backend for storage
      await fetch('/save-fcm-token', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ token }),
      });
      console.log("[Firebase] FCM token registered with server.");
    }
  } catch (e) {
    console.warn("[Firebase] FCM token error:", e.message);
  }

  // 3. Handle foreground FCM messages (when tab is open)
  messaging.onMessage(function (payload) {
    console.log("[Firebase] Foreground FCM received:", payload);
    showInAppNotification(payload);
  });

  // 4. Listen to Realtime DB for new hazard reports → update dashboard live
  listenForNewReports();
}

// ── Show in-app notification banner ───────────────────────────────
function showInAppNotification(payload) {
  const title = payload.notification?.title || '🚨 New Hazard Report';
  const body  = payload.notification?.body  || 'A new hazard was reported.';

  const banner = document.createElement('div');
  banner.style.cssText = `
    position: fixed; top: 20px; right: 20px; z-index: 9999;
    background: linear-gradient(135deg, rgba(255,56,96,0.95), rgba(255,140,0,0.9));
    border-radius: 12px; padding: 16px 20px; max-width: 320px;
    box-shadow: 0 8px 32px rgba(0,0,0,0.6); color: #fff;
    font-family: 'Inter', sans-serif; animation: slideInRight 0.35s ease;
    cursor: pointer;
  `;
  banner.innerHTML = `
    <div style="font-size:0.88rem;font-weight:700;margin-bottom:5px">${title}</div>
    <div style="font-size:0.78rem;opacity:0.9">${body}</div>
    <div style="font-size:0.7rem;opacity:0.65;margin-top:6px">Click to view authority dashboard</div>
  `;
  banner.onclick = () => window.location.href = '/authority';

  document.body.appendChild(banner);
  setTimeout(() => banner.remove(), 8000);
}

// ── Real-time Realtime DB listener for authority dashboard ─────────
function listenForNewReports() {
  if (!database) return;

  let isFirst = true;
  const reportsRef = database.ref('hazard_reports');

  reportsRef.on('child_added', function (snapshot) {
    // Skip existing data on initial load
    if (isFirst) return;

    const report = snapshot.val();
    console.log("[Firebase] New report detected:", report);

    // Update stat counters in the DOM if they exist
    updateStatCounter('stat-total-reports',  1);
    updateStatCounter('stat-active-hazards', 1);

    // Flash the page title
    const title = document.title;
    document.title = '🚨 NEW HAZARD — ' + title;
    setTimeout(() => document.title = title, 5000);

    // Add new row to reports table without refresh
    injectReportRow(report);
  });

  // After first load, mark as done
  reportsRef.once('value', () => { isFirst = false; });
}

// ── Increment a stat counter element ──────────────────────────────
function updateStatCounter(elementId, delta) {
  const el = document.getElementById(elementId);
  if (!el) return;
  const current = parseInt(el.textContent) || 0;
  el.textContent = current + delta;
  el.style.animation = 'none';
  el.offsetHeight; // reflow
  el.style.animation = 'countUp 0.4s ease';
}

// ── Inject a new report row into authority dashboard table ─────────
function injectReportRow(report) {
  const tbody = document.getElementById('reports-tbody');
  if (!tbody) return;

  const tr = document.createElement('tr');
  tr.style.animation  = 'fadeInRow 0.5s ease';
  tr.style.background = 'rgba(255,56,96,0.05)';
  tr.innerHTML = `
    <td style="color:var(--txt3)">${report.id || '—'}</td>
    <td style="color:var(--txt);font-weight:600">${report.type || ''}</td>
    <td>${report.location || ''}</td>
    <td>${report.reporter || ''}</td>
    <td>${report.time || ''}</td>
    <td><span class="badge badge-active">Active</span></td>
  `;
  tbody.insertBefore(tr, tbody.firstChild);
}

// ── CSS animations (injected once) ────────────────────────────────
(function () {
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideInRight {
      from { transform: translateX(120%); opacity: 0; }
      to   { transform: translateX(0);    opacity: 1; }
    }
    @keyframes fadeInRow {
      from { opacity: 0; transform: translateX(-10px); }
      to   { opacity: 1; transform: translateX(0); }
    }
    @keyframes countUp {
      0%   { transform: scale(1.3); color: var(--cyan); }
      100% { transform: scale(1);   color: inherit; }
    }
  `;
  document.head.appendChild(style);
})();
