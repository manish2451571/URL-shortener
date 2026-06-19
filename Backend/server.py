from flask import Flask, request, jsonify, redirect
from flask_cors import CORS
import sqlite3, os, string, random, datetime

app = Flask(__name__)
CORS(app)

DB_PATH  = os.path.join(os.path.dirname(__file__), '..', 'Database', 'urls.db')
BASE_URL = 'http://localhost:5000'

def get_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with get_db() as conn:
        conn.executescript('''
            CREATE TABLE IF NOT EXISTS urls (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                original   TEXT NOT NULL,
                code       TEXT UNIQUE NOT NULL,
                clicks     INTEGER DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
        ''')

def gen_code(length=6):
    chars = string.ascii_letters + string.digits
    return ''.join(random.choices(chars, k=length))

# ── Shorten ───────────────────────────────────────────────────
@app.route('/shorten', methods=['POST'])
def shorten():
    data     = request.get_json()
    original = data.get('url', '').strip()
    custom   = data.get('custom', '').strip()

    if not original:
        return jsonify({'error': 'URL is required'}), 400
    if not original.startswith(('http://', 'https://')):
        original = 'https://' + original

    with get_db() as conn:
        # Return existing short URL if already shortened
        existing = conn.execute(
            'SELECT * FROM urls WHERE original=?', (original,)
        ).fetchone()
        if existing and not custom:
            return jsonify({
                'short_url': f"{BASE_URL}/r/{existing['code']}",
                'code':      existing['code'],
                'original':  existing['original'],
                'clicks':    existing['clicks'],
                'created_at': existing['created_at']
            })

        code = custom if custom else gen_code()

        # Check custom code not taken
        if conn.execute('SELECT id FROM urls WHERE code=?', (code,)).fetchone():
            return jsonify({'error': 'Custom code already taken'}), 409

        conn.execute(
            'INSERT INTO urls (original, code, created_at) VALUES (?,?,?)',
            (original, code, datetime.datetime.now().isoformat())
        )

    return jsonify({
        'short_url': f"{BASE_URL}/r/{code}",
        'code':      code,
        'original':  original,
        'clicks':    0,
        'created_at': datetime.datetime.now().isoformat()
    })

# ── Redirect ──────────────────────────────────────────────────
@app.route('/r/<code>')
def redirect_url(code):
    with get_db() as conn:
        row = conn.execute('SELECT * FROM urls WHERE code=?', (code,)).fetchone()
        if not row:
            return jsonify({'error': 'Short URL not found'}), 404
        conn.execute('UPDATE urls SET clicks = clicks + 1 WHERE code=?', (code,))
    return redirect(row['original'])

# ── All URLs ──────────────────────────────────────────────────
@app.route('/urls', methods=['GET'])
def get_urls():
    with get_db() as conn:
        rows = conn.execute(
            'SELECT * FROM urls ORDER BY created_at DESC'
        ).fetchall()
    return jsonify([dict(r) for r in rows])

# ── Stats ─────────────────────────────────────────────────────
@app.route('/urls/<code>', methods=['GET'])
def get_stats(code):
    with get_db() as conn:
        row = conn.execute('SELECT * FROM urls WHERE code=?', (code,)).fetchone()
    if not row:
        return jsonify({'error': 'Not found'}), 404
    return jsonify(dict(row))

# ── Delete ────────────────────────────────────────────────────
@app.route('/urls/<code>', methods=['DELETE'])
def delete_url(code):
    with get_db() as conn:
        conn.execute('DELETE FROM urls WHERE code=?', (code,))
    return jsonify({'message': 'Deleted'})

if __name__ == '__main__':
    init_db()
    app.run(debug=True, port=5000)
