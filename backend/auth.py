"""
auth.py — Authentication Blueprint
====================================
Endpoints:
  POST /auth/register  — daftar akun baru
  POST /auth/login     — login, kembalikan session token
  POST /auth/logout    — hapus session
  GET  /auth/me        — info user yang sedang login

Database: SQLite (backend/users.db)
Primary key: username
"""

import sqlite3
import hashlib
import secrets
import re
from datetime import date
from pathlib import Path
from functools import wraps
from typing import Optional

from flask import Blueprint, request, jsonify, g

auth_bp = Blueprint("auth", __name__, url_prefix="/auth")

DB_PATH = Path(__file__).parent / "users.db"


# ── Database helpers ──────────────────────────────────────────────────────────

def get_db() -> sqlite3.Connection:
    """Buka koneksi DB; satu koneksi per request (disimpan di g)."""
    if "db" not in g:
        g.db = sqlite3.connect(str(DB_PATH), detect_types=sqlite3.PARSE_DECLTYPES)
        g.db.row_factory = sqlite3.Row
    return g.db


def close_db(e=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    """Buat tabel users dan sessions jika belum ada."""
    db = sqlite3.connect(str(DB_PATH))
    db.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            username      TEXT PRIMARY KEY,
            nama_lengkap  TEXT NOT NULL,
            email         TEXT NOT NULL UNIQUE,
            tanggal_lahir TEXT NOT NULL,
            jenis_kelamin TEXT NOT NULL CHECK(jenis_kelamin IN ('Laki-laki','Perempuan')),
            password_hash TEXT NOT NULL,
            role          TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin')),
            created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime'))
        );

        CREATE TABLE IF NOT EXISTS sessions (
            token      TEXT PRIMARY KEY,
            username   TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
            created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
        );
    """)
    # Migrasi: tambah kolom role jika DB lama belum punya
    try:
        db.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin'))")
        db.commit()
    except Exception:
        pass  # kolom sudah ada
    db.close()


# ── Password utils ────────────────────────────────────────────────────────────

def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()


def verify_password(password: str, hashed: str) -> bool:
    return hash_password(password) == hashed


# ── Auth decorator (untuk protect endpoint lain) ──────────────────────────────

def login_required(f):
    """Dekorator: pastikan request punya token session yang valid."""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get("X-Auth-Token") or \
                request.cookies.get("auth_token")
        if not token:
            return jsonify({"success": False,
                            "error": "Login diperlukan"}), 401
        db   = get_db()
        sess = db.execute(
            "SELECT username FROM sessions WHERE token = ?", (token,)
        ).fetchone()
        if not sess:
            return jsonify({"success": False,
                            "error": "Token tidak valid atau sudah expired"}), 401
        g.current_user = sess["username"]
        return f(*args, **kwargs)
    return decorated


# ── Validation helpers ────────────────────────────────────────────────────────

def _validate_register(data: dict) -> Optional[str]:
    """Return pesan error pertama yang ditemukan, atau None jika valid."""
    required = ["username", "nama_lengkap", "email",
                "tanggal_lahir", "jenis_kelamin", "password"]
    for field in required:
        if not data.get(field, "").strip():
            return f"Field '{field}' tidak boleh kosong."

    # Username: 3-30 karakter, hanya huruf/angka/underscore
    if not re.match(r"^[a-zA-Z0-9_]{3,30}$", data["username"]):
        return "Username hanya boleh huruf, angka, dan underscore (3–30 karakter)."

    # Email
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", data["email"]):
        return "Format email tidak valid."

    # Tanggal lahir: YYYY-MM-DD, tidak boleh di masa depan
    try:
        tgl = date.fromisoformat(data["tanggal_lahir"])
        if tgl >= date.today():
            return "Tanggal lahir harus sebelum hari ini."
    except ValueError:
        return "Format tanggal lahir tidak valid (YYYY-MM-DD)."

    # Jenis kelamin
    if data["jenis_kelamin"] not in ("Laki-laki", "Perempuan"):
        return "Jenis kelamin harus 'Laki-laki' atau 'Perempuan'."

    # Password minimal 6 karakter
    if len(data["password"]) < 6:
        return "Password minimal 6 karakter."

    return None


# ── Routes ────────────────────────────────────────────────────────────────────

@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    # Validasi
    err = _validate_register(data)
    if err:
        return jsonify({"success": False, "error": err}), 400

    db = get_db()

    # Cek duplikat username
    if db.execute("SELECT 1 FROM users WHERE username = ?",
                  (data["username"],)).fetchone():
        return jsonify({"success": False,
                        "error": "Username sudah digunakan."}), 409

    # Cek duplikat email
    if db.execute("SELECT 1 FROM users WHERE email = ?",
                  (data["email"],)).fetchone():
        return jsonify({"success": False,
                        "error": "Email sudah terdaftar."}), 409

    try:
        db.execute(
            """INSERT INTO users
               (username, nama_lengkap, email, tanggal_lahir,
                jenis_kelamin, password_hash)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (
                data["username"].strip(),
                data["nama_lengkap"].strip(),
                data["email"].strip().lower(),
                data["tanggal_lahir"],
                data["jenis_kelamin"],
                hash_password(data["password"]),
            ),
        )
        db.commit()
    except sqlite3.IntegrityError as e:
        return jsonify({"success": False, "error": str(e)}), 409

    return jsonify({
        "success": True,
        "message": "Akun berhasil dibuat. Silakan login.",
    }), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    username = data.get("username", "").strip()
    password = data.get("password", "")

    if not username or not password:
        return jsonify({"success": False,
                        "error": "Username dan password wajib diisi."}), 400

    db   = get_db()
    user = db.execute(
        "SELECT * FROM users WHERE username = ?", (username,)
    ).fetchone()

    if not user or not verify_password(password, user["password_hash"]):
        return jsonify({"success": False,
                        "error": "Username atau password salah."}), 401

    # Buat session token
    token = secrets.token_hex(32)
    db.execute(
        "INSERT INTO sessions (token, username) VALUES (?, ?)",
        (token, username),
    )
    db.commit()

    return jsonify({
        "success":  True,
        "message":  f"Selamat datang, {user['nama_lengkap']}!",
        "token":    token,
        "user": {
            "username":      user["username"],
            "nama_lengkap":  user["nama_lengkap"],
            "email":         user["email"],
            "tanggal_lahir": user["tanggal_lahir"],
            "jenis_kelamin": user["jenis_kelamin"],
            "role":          user["role"] if "role" in user.keys() else "user",
        },
    })


@auth_bp.route("/logout", methods=["POST"])
def logout():
    token = request.headers.get("X-Auth-Token") or \
            request.cookies.get("auth_token")
    if token:
        db = get_db()
        db.execute("DELETE FROM sessions WHERE token = ?", (token,))
        db.commit()
    return jsonify({"success": True, "message": "Berhasil logout."})


@auth_bp.route("/me", methods=["GET"])
@login_required
def me():
    db   = get_db()
    user = db.execute(
        """SELECT username, nama_lengkap, email,
                  tanggal_lahir, jenis_kelamin, role, created_at
           FROM users WHERE username = ?""",
        (g.current_user,),
    ).fetchone()

    if not user:
        return jsonify({"success": False, "error": "User tidak ditemukan."}), 404

    return jsonify({
        "success": True,
        "user": dict(user),
    })


# ── Admin decorator ───────────────────────────────────────────────────────────

def admin_required(f):
    """Dekorator: pastikan user sudah login DAN role = admin."""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get("X-Auth-Token") or \
                request.cookies.get("auth_token")
        if not token:
            return jsonify({"success": False, "error": "Login diperlukan"}), 401
        db   = get_db()
        sess = db.execute(
            "SELECT username FROM sessions WHERE token = ?", (token,)
        ).fetchone()
        if not sess:
            return jsonify({"success": False, "error": "Token tidak valid"}), 401
        user = db.execute(
            "SELECT role FROM users WHERE username = ?", (sess["username"],)
        ).fetchone()
        if not user or (user["role"] if "role" in user.keys() else "user") != "admin":
            return jsonify({"success": False, "error": "Akses ditolak. Hanya admin."}), 403
        g.current_user = sess["username"]
        return f(*args, **kwargs)
    return decorated


# ── Predictions history ───────────────────────────────────────────────────────

def init_predictions_db():
    """Buat tabel predictions jika belum ada."""
    db = sqlite3.connect(str(DB_PATH))
    db.executescript("""
        CREATE TABLE IF NOT EXISTS predictions (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            username    TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
            result      TEXT NOT NULL,
            confidence  REAL NOT NULL,
            image_b64   TEXT,
            created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
        );
    """)
    db.commit()
    db.close()


@auth_bp.route("/history", methods=["POST"])
@login_required
def save_prediction():
    """Simpan satu hasil prediksi ke riwayat user yang sedang login."""
    data = request.get_json(silent=True) or {}
    result     = data.get("result", "").strip()
    confidence = data.get("confidence")
    image_b64  = data.get("image_b64", "")   # base64 string dari frontend

    if not result or confidence is None:
        return jsonify({"success": False, "error": "Field 'result' dan 'confidence' wajib diisi."}), 400

    db = get_db()
    db.execute(
        "INSERT INTO predictions (username, result, confidence, image_b64) VALUES (?, ?, ?, ?)",
        (g.current_user, result, float(confidence), image_b64)
    )
    db.commit()
    return jsonify({"success": True, "message": "Riwayat disimpan."})


@auth_bp.route("/admin/history", methods=["GET"])
@admin_required
def admin_get_history():
    """Ambil semua riwayat klasifikasi semua user (admin only)."""
    db    = get_db()
    page  = max(1, int(request.args.get("page",  1)))
    limit = min(50, max(1, int(request.args.get("limit", 20))))
    q     = request.args.get("q", "").strip()   # filter nama/username

    base_sql = """
        SELECT p.id, p.username, u.nama_lengkap,
               p.result, p.confidence, p.image_b64, p.created_at
        FROM predictions p
        JOIN users u ON u.username = p.username
    """
    if q:
        like   = f"%{q}%"
        rows   = db.execute(
            base_sql + " WHERE p.username LIKE ? OR u.nama_lengkap LIKE ? OR p.result LIKE ?"
            " ORDER BY p.created_at DESC LIMIT ? OFFSET ?",
            (like, like, like, limit, (page - 1) * limit)
        ).fetchall()
        total  = db.execute(
            "SELECT COUNT(*) FROM predictions p JOIN users u ON u.username=p.username"
            " WHERE p.username LIKE ? OR u.nama_lengkap LIKE ? OR p.result LIKE ?",
            (like, like, like)
        ).fetchone()[0]
    else:
        rows   = db.execute(
            base_sql + " ORDER BY p.created_at DESC LIMIT ? OFFSET ?",
            (limit, (page - 1) * limit)
        ).fetchall()
        total  = db.execute("SELECT COUNT(*) FROM predictions").fetchone()[0]

    return jsonify({
        "success": True,
        "total":   total,
        "page":    page,
        "limit":   limit,
        "history": [dict(r) for r in rows],
    })


@auth_bp.route("/admin/history/<int:pred_id>", methods=["DELETE"])
@admin_required
def admin_delete_history(pred_id):
    """Hapus satu entri riwayat (admin only)."""
    db = get_db()
    if not db.execute("SELECT 1 FROM predictions WHERE id=?", (pred_id,)).fetchone():
        return jsonify({"success": False, "error": "Data tidak ditemukan."}), 404
    db.execute("DELETE FROM predictions WHERE id=?", (pred_id,))
    db.commit()
    return jsonify({"success": True, "message": "Riwayat berhasil dihapus."})
