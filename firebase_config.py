"""
firebase_config.py — Firebase Admin SDK initialisation
========================================================
SETUP STEPS:
  1. Go to https://console.firebase.google.com/
  2. Create a new project (or open existing)
  3. Project Settings → Service Accounts → Generate new private key
  4. Save the downloaded JSON as  serviceAccountKey.json  in this folder
  5. Project Settings → General → copy the databaseURL
     (format: https://YOUR-PROJECT-default-rtdb.firebaseio.com)
  6. Project Settings → Cloud Messaging → Web Push certificates
     → Generate key pair → copy the VAPID key into static/js/firebase-client.js
"""

import os
import firebase_admin
from firebase_admin import credentials, db, messaging

# ── Fill in your Firebase Realtime Database URL below ──────────────
FIREBASE_DATABASE_URL = "https://ocean-hazard-platform-9be91-default-rtdb.firebaseio.com"
SERVICE_ACCOUNT_FILE  = os.path.join(os.path.dirname(__file__), "serviceAccountKey.json")

_firebase_ready = False


def init_firebase():
    """Initialise Firebase Admin SDK. Safe to call multiple times."""
    global _firebase_ready
    if _firebase_ready:
        return True
    if not os.path.exists(SERVICE_ACCOUNT_FILE):
        print("[Firebase] serviceAccountKey.json not found — Firebase disabled.")
        return False
    if "YOUR-PROJECT" in FIREBASE_DATABASE_URL:
        print("[Firebase] Database URL not configured — Firebase disabled.")
        return False
    try:
        cred = credentials.Certificate(SERVICE_ACCOUNT_FILE)
        firebase_admin.initialize_app(cred, {"databaseURL": FIREBASE_DATABASE_URL})
        _firebase_ready = True
        print("[Firebase] OK - Firebase Admin SDK initialised successfully.")
        return True
    except Exception as e:
        print(f"[Firebase] ERROR - Init failed: {e}")
        return False


def is_ready():
    return _firebase_ready


def save_report_to_db(report: dict):
    """Save a hazard report to Firebase Realtime Database."""
    if not _firebase_ready:
        return
    try:
        ref = db.reference("hazard_reports")
        ref.push({
            "id":          report.get("id"),
            "type":        report.get("type"),
            "location":    report.get("location"),
            "description": report.get("description"),
            "time":        report.get("time"),
            "date":        report.get("date"),
            "reporter":    report.get("reporter"),
            "status":      report.get("status"),
            "lat":         report.get("lat"),
            "lng":         report.get("lng"),
        })
        print(f"[Firebase] Report saved to Realtime DB: {report.get('type')} @ {report.get('location')}")
    except Exception as e:
        print(f"[Firebase] DB save error: {e}")


def send_push_notification(report: dict, tokens: list):
    """Send FCM push notification to all registered authority devices."""
    if not _firebase_ready or not tokens:
        return
    try:
        message = messaging.MulticastMessage(
            notification=messaging.Notification(
                title=f"🚨 New {report.get('type', 'Hazard')} Report",
                body=f"📍 {report.get('location')} — {report.get('time')}",
            ),
            data={
                "hazard_type": str(report.get("type", "")),
                "location":    str(report.get("location", "")),
                "time":        str(report.get("time", "")),
                "report_id":   str(report.get("id", "")),
            },
            tokens=tokens,
        )
        response = messaging.send_each_for_multicast(message)
        print(f"[Firebase] FCM sent — success: {response.success_count}, fail: {response.failure_count}")
    except Exception as e:
        print(f"[Firebase] FCM send error: {e}")
