/* ================================================================
   firebase-messaging-sw.js
   Firebase Cloud Messaging Service Worker
   Served from: /firebase-messaging-sw.js  (root path — required by FCM)
   ================================================================

   SETUP: Replace the firebaseConfig values below with YOUR project values
   from Firebase Console → Project Settings → Your apps → SDK setup
   ================================================================ */

importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

// ── YOUR FIREBASE CONFIG (same as firebase-client.js) ────────────
const firebaseConfig = {
  apiKey:            "AIzaSyDLcrUjNlYLbrRygrm-7OLv_XhUIVHZ8Hs",
  authDomain:        "ocean-hazard-platform-9be91.firebaseapp.com",
  databaseURL:       "https://ocean-hazard-platform-9be91-default-rtdb.firebaseio.com",
  projectId:         "ocean-hazard-platform-9be91",
  storageBucket:     "ocean-hazard-platform-9be91.firebasestorage.app",
  messagingSenderId: "1006102162469",
  appId:             "1:1006102162469:web:04612e6faaa36a5301a3cc",
};

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

// ── Handle background push notifications (when browser tab is hidden) ──
messaging.onBackgroundMessage(function (payload) {
  console.log('[SW] Background FCM received:', payload);

  const title   = payload.notification?.title || '🚨 New Hazard Report';
  const options = {
    body:    payload.notification?.body || 'A new hazard has been reported.',
    icon:    '/static/images/icon.png',
    badge:   '/static/images/icon.png',
    tag:     'hazard-alert',
    data:    payload.data,
    actions: [
      { action: 'view',    title: '👁 View Report' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };

  self.registration.showNotification(title, options);
});

// ── Handle notification click ────────────────────────────────────
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  if (event.action === 'view' || !event.action) {
    event.waitUntil(
      clients.openWindow('/authority')
    );
  }
});
