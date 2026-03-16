from flask import Flask, render_template, request, redirect, url_for, session, jsonify, send_from_directory
import os
from datetime import datetime
from werkzeug.utils import secure_filename
import firebase_config  # Firebase Admin SDK wrapper

app = Flask(__name__)
app.secret_key = 'ocean_hazard_secret_2024'

# ── Upload config ──────────────────────────────────────
UPLOAD_FOLDER = os.path.join('static', 'images', 'uploads')
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# ── Initialise Firebase (non-blocking if not configured) ─
firebase_config.init_firebase()


# ── Demo credentials ───────────────────────────────────
USERS = {
    'user':      {'password': 'user123',  'role': 'user',      'name': 'John User'},
    'authority': {'password': 'auth123',  'role': 'authority', 'name': 'Authority Officer'},
}

# ── In-memory data store (replace with DB later) ───────
hazard_reports = [
    {'id': 1, 'type': 'Oil Spill',  'location': 'Chennai Coast',  'description': 'Large oil slick spotted near the shore.', 'time': '10:30 AM', 'date': '2024-03-16', 'reporter': 'user', 'status': 'Active',  'image': None, 'lat': 13.0827, 'lng': 80.2707},
    {'id': 2, 'type': 'Pollution',  'location': 'Marina Beach',   'description': 'Heavy plastic waste accumulation on beach.', 'time': '11:15 AM', 'date': '2024-03-16', 'reporter': 'user', 'status': 'Active',  'image': None, 'lat': 13.1900, 'lng': 80.2950},
    {'id': 3, 'type': 'Flood',      'location': 'Ennore',         'description': 'Flood warning: coastal areas at risk.', 'time': '12:00 PM', 'date': '2024-03-16', 'reporter': 'user', 'status': 'Warning', 'image': None, 'lat': 13.2200, 'lng': 80.3200},
]
authority_alerts = [
    {'id': 1, 'title': 'Tsunami Watch',  'message': 'Tsunami watch issued for Bay of Bengal region.', 'severity': 'High',   'time': '09:00 AM', 'date': '2024-03-16'},
    {'id': 2, 'title': 'Cyclone Alert',  'message': 'Cyclone approaching the Arabian Sea coastline.', 'severity': 'Medium', 'time': '10:00 AM', 'date': '2024-03-16'},
]
support_requests = []
report_id_counter = [4]

# ── FCM token store (authority device tokens) ───────────
fcm_tokens = []  # populated when authority logs in on their device

# ── Helpers ────────────────────────────────────────────
def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def login_required(f):
    from functools import wraps
    @wraps(f)
    def wrapper(*args, **kwargs):
        if 'user' not in session:
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return wrapper

def authority_required(f):
    from functools import wraps
    @wraps(f)
    def wrapper(*args, **kwargs):
        if 'user' not in session or session.get('role') != 'authority':
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return wrapper

# ── Routes ─────────────────────────────────────────────

@app.route('/')
def index():
    if 'user' in session:
        return redirect(url_for('authority_dashboard') if session['role'] == 'authority' else url_for('user_dashboard'))
    return redirect(url_for('login'))

@app.route('/login', methods=['GET', 'POST'])
def login():
    error = None
    if request.method == 'POST':
        username = request.form.get('username', '').strip()
        password = request.form.get('password', '').strip()
        if username in USERS and USERS[username]['password'] == password:
            session['user'] = username
            session['role'] = USERS[username]['role']
            session['name'] = USERS[username]['name']
            return redirect(url_for('authority_dashboard') if session['role'] == 'authority' else url_for('user_dashboard'))
        error = 'Invalid username or password. Please try again.'
    return render_template('index.html', error=error)

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))

# Dashboard
@app.route('/dashboard')
@login_required
def user_dashboard():
    return render_template('user_dashboard.html',
        reports=list(reversed(hazard_reports))[:3],
        total_reports=len(hazard_reports),
        active_hazards=sum(1 for r in hazard_reports if r['status'] == 'Active'),
        total_alerts=len(authority_alerts),
        users_online=5
    )

@app.route('/authority')
@authority_required
def authority_dashboard():
    return render_template('authority_dashboard.html',
        reports=list(reversed(hazard_reports)),
        alerts=list(reversed(authority_alerts)),
        total_reports=len(hazard_reports),
        active_hazards=sum(1 for r in hazard_reports if r['status'] == 'Active'),
        total_alerts=len(authority_alerts),
        pending=sum(1 for r in hazard_reports if r['status'] == 'Active')
    )

# Report Hazard
@app.route('/report-hazard')
@login_required
def report_hazard():
    return render_template('report_hazard.html')

@app.route('/submit-report', methods=['POST'])
@login_required
def submit_report():
    hazard_type  = request.form.get('hazard_type', '')
    location     = request.form.get('location', '')
    description  = request.form.get('description', '')
    time_str     = request.form.get('time') or datetime.now().strftime('%I:%M %p')
    image_file   = None

    # Read pinned coordinates from map picker
    try:
        lat = float(request.form.get('lat', 0))
        lng = float(request.form.get('lng', 0))
    except (ValueError, TypeError):
        lat = None
        lng = None

    if 'image' in request.files:
        f = request.files['image']
        if f and f.filename and allowed_file(f.filename):
            fname = secure_filename(f.filename)
            f.save(os.path.join(app.config['UPLOAD_FOLDER'], fname))
            image_file = fname

    report = {
        'id':          report_id_counter[0],
        'type':        hazard_type,
        'location':    location,
        'description': description,
        'time':        time_str,
        'date':        datetime.now().strftime('%Y-%m-%d'),
        'reporter':    session['user'],
        'status':      'Active',
        'image':       image_file,
        'lat':         lat,
        'lng':         lng,
    }
    hazard_reports.append(report)
    report_id_counter[0] += 1

    alert = {
        'id':       len(authority_alerts) + 1,
        'title':    f'New {hazard_type} Report',
        'message':  f'{hazard_type} reported at {location} by {session["name"]}.',
        'severity': 'High',
        'time':     datetime.now().strftime('%I:%M %p'),
        'date':     datetime.now().strftime('%Y-%m-%d'),
    }
    authority_alerts.append(alert)

    # ── Firebase: save to Realtime DB + send FCM push ────
    firebase_config.save_report_to_db(report)
    firebase_config.send_push_notification(report, fcm_tokens)

    return redirect(url_for('community_reports'))

# Feature pages
@app.route('/live-map')
@login_required
def live_map():
    return render_template('live_map.html')

@app.route('/upload-image')
@login_required
def upload_image():
    return render_template('upload_image.html')

@app.route('/upload', methods=['POST'])
@login_required
def upload():
    if 'image' not in request.files:
        return jsonify({'success': False, 'error': 'No file provided'}), 400
    f = request.files['image']
    if f and allowed_file(f.filename):
        fname = secure_filename(f.filename)
        f.save(os.path.join(app.config['UPLOAD_FOLDER'], fname))
        return jsonify({'success': True, 'filename': fname})
    return jsonify({'success': False, 'error': 'Invalid file type'}), 400

@app.route('/community-reports')
@login_required
def community_reports():
    return render_template('community_reports.html', reports=list(reversed(hazard_reports)))

@app.route('/authority-alerts')
@login_required
def alerts_page():
    return render_template('authority_alerts.html', alerts=list(reversed(authority_alerts)))

@app.route('/support', methods=['GET', 'POST'])
@login_required
def support():
    success = False
    if request.method == 'POST':
        support_requests.append({
            'name':    request.form.get('name'),
            'email':   request.form.get('email'),
            'subject': request.form.get('subject'),
            'message': request.form.get('message'),
            'user':    session['user'],
            'time':    datetime.now().strftime('%Y-%m-%d %I:%M %p'),
        })
        success = True
    return render_template('support_request.html', success=success)

@app.route('/hazard-history')
@login_required
def hazard_history():
    return render_template('hazard_history.html', reports=list(reversed(hazard_reports)))

@app.route('/safety-tips')
@login_required
def safety_tips():
    return render_template('safety_tips.html')

@app.route('/settings')
@login_required
def settings():
    return render_template('settings.html')

@app.route('/assist')
@login_required
def assist():
    return render_template('assist.html')

@app.route('/help')
@login_required
def help_page():
    return render_template('help.html')

# API endpoints
@app.route('/api/reports')
@login_required
def api_reports():
    return jsonify(hazard_reports)

@app.route('/api/alerts')
@login_required
def api_alerts():
    return jsonify(authority_alerts)

@app.route('/api/stats')
@login_required
def api_stats():
    """API for authority dashboard real-time stats polling."""
    return jsonify({
        'total_reports':  len(hazard_reports),
        'active_hazards': sum(1 for r in hazard_reports if r['status'] == 'Active'),
        'total_alerts':   len(authority_alerts),
        'latest_reports': list(reversed(hazard_reports))[:5],
        'latest_alerts':  list(reversed(authority_alerts))[:3],
    })

# ── FCM Token Registration ───────────────────────────────
@app.route('/save-fcm-token', methods=['POST'])
@login_required
def save_fcm_token():
    """Authority device registers its FCM token for push notifications."""
    if session.get('role') != 'authority':
        return jsonify({'success': False, 'error': 'Authority only'}), 403
    data  = request.get_json()
    token = data.get('token') if data else None
    if token and token not in fcm_tokens:
        fcm_tokens.append(token)
        print(f'[FCM] Authority token registered. Total devices: {len(fcm_tokens)}')
        return jsonify({'success': True, 'devices': len(fcm_tokens)})
    return jsonify({'success': False, 'error': 'No token provided'}), 400

# ── Serve Firebase Messaging Service Worker ──────────────
# Must be served from root path for FCM to work
@app.route('/firebase-messaging-sw.js')
def firebase_sw():
    return send_from_directory('static', 'firebase-messaging-sw.js',
                               mimetype='application/javascript')

if __name__ == '__main__':
    app.run(debug=True)
