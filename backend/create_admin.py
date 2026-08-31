"""
create_admin.py — Buat akun admin di database Railway
======================================================
Jalankan SEKALI dari folder project:
    python backend/create_admin.py

Atau via Railway shell:
    python backend/create_admin.py
"""

import sqlite3
import hashlib
import secrets
from pathlib import Path

DB_PATH = Path(__file__).parent / "users.db"

def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

# ── Konfigurasi admin ─────────────────────────────────────────────────────────
ADMIN_USERNAME  = "admin"
ADMIN_PASSWORD  = "Admin@2024"
ADMIN_NAME      = "Administrator"
ADMIN_EMAIL     = "admin@catbreed.com"
ADMIN_BIRTH     = "1990-01-01"
ADMIN_GENDER    = "Laki-laki"

def main():
    if not DB_PATH.exists():
        print(f"❌ DB tidak ditemukan: {DB_PATH}")
        print("   Pastikan jalankan app dulu agar DB ter-inisialisasi.")
        return

    db = sqlite3.connect(str(DB_PATH))
    db.row_factory = sqlite3.Row

    # Cek apakah sudah ada
    existing = db.execute(
        "SELECT username, role FROM users WHERE username = ?", (ADMIN_USERNAME,)
    ).fetchone()

    if existing:
        # Update role jadi admin kalau belum
        db.execute("UPDATE users SET role = 'admin' WHERE username = ?", (ADMIN_USERNAME,))
        db.commit()
        print(f"✅ User '{ADMIN_USERNAME}' sudah ada — role diupdate ke admin.")
    else:
        db.execute(
            """INSERT INTO users
               (username, nama_lengkap, email, tanggal_lahir, jenis_kelamin, password_hash, role)
               VALUES (?, ?, ?, ?, ?, ?, 'admin')""",
            (ADMIN_USERNAME, ADMIN_NAME, ADMIN_EMAIL,
             ADMIN_BIRTH, ADMIN_GENDER, hash_password(ADMIN_PASSWORD))
        )
        db.commit()
        print(f"✅ Akun admin berhasil dibuat!")

    print(f"\n   Username : {ADMIN_USERNAME}")
    print(f"   Password : {ADMIN_PASSWORD}")
    print(f"   Role     : admin")
    db.close()

if __name__ == "__main__":
    main()
