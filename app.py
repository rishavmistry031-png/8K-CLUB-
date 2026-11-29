import os
import time
import sqlite3
import secrets

from flask import Flask, request, jsonify, session, send_from_directory
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__, static_folder="static")
app.secret_key = os.environ.get("SECRET_KEY", secrets.token_hex(32))

DB = "8kclub.db"
ROUND_TIME = 30


def connect():
    db = sqlite3.connect(DB)
    db.row_factory = sqlite3.Row
    return db


def get_color(n):
    if n in (0, 5):
        return "Violet"
    if n in (1, 3, 7, 9):
        return "Green"
    return "Red"


def create_round(db):
    old = db.execute(
        "SELECT period FROM rounds ORDER BY id DESC LIMIT 1"
    ).fetchone()

    period = str(int(old["period"]) + 1).zfill(6) if old else "000001"
    number = secrets.randbelow(10)
    now = time.time()

    db.execute(
        "INSERT INTO rounds VALUES(NULL,?,?,?,?,0)",
        (period, number, get_color(number), now + ROUND_TIME)
    )


def setup():
    with connect() as db:
        db.execute("""
        CREATE TABLE IF NOT EXISTS users(
            id INTEGER PRIMARY KEY,
            username TEXT UNIQUE,
            password TEXT,
            coins INTEGER DEFAULT 100,
            admin INTEGER DEFAULT 0
        )
        """)

        db.execute("""
        CREATE TABLE IF NOT EXISTS rounds(
            id INTEGER PRIMARY KEY,
            period TEXT,
            number INTEGER,
            color TEXT,
            end_time REAL,
            revealed INTEGER DEFAULT 0
        )
        """)

        db.execute("""
        CREATE TABLE IF NOT EXISTS guesses(
            id INTEGER PRIMARY KEY,
            user_id INTEGER,
            round_id INTEGER,
            guess TEXT,
            UNIQUE(user_id, round_id)
        )
        """)

        if not db.execute("SELECT id FROM rounds").fetchone():
            create_round(db)

        admin_password = os.environ.get("ADMIN_PASSWORD")
        if admin_password:
            db.execute(
                """INSERT OR IGNORE INTO users
                (username,password,coins,admin)
                VALUES(?,?,100,1)""",
                (
                    os.environ.get("ADMIN_USERNAME", "admin"),
                    generate_password_hash(admin_password)
                )
            )


def settle():
    with connect() as db:
        r = db.execute(
            "SELECT * FROM rounds ORDER BY id DESC LIMIT 1"
        ).fetchone()

        if not r:
            create_round(db)
            return

        if time.time() >= r["end_time"] and not r["revealed"]:
            db.execute(
                "UPDATE rounds SET revealed=1 WHERE id=?",
                (r["id"],)
            )

            guesses = db.execute(
                "SELECT * FROM guesses WHERE round_id=?",
                (r["id"],)
            ).fetchall()

            for g in guesses:
                if g["guess"] == r["color"]:
                    db.execute(
                        "UPDATE users SET coins=coins+5 WHERE id=?",
                        (g["user_id"],)
                    )

            create_round(db)


def user():
    uid = session.get("uid")
    if not uid:
        return None

    with connect() as db:
        u = db.execute(
            "SELECT * FROM users WHERE id=?", (uid,)
        ).fetchone()
        return dict(u) if u else None


@app.route("/")
def home():
    return send_from_directory("static", "index.html")


@app.route("/api/register", methods=["POST"])
def register():
    data = request.json or {}
    name = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))

    if len(name) < 3 or len(password) < 8:
        return jsonify(error="Username বা password সঠিক নয়"), 400

    try:
        with connect() as db:
            cur = db.execute(
                "INSERT INTO users(username,password) VALUES(?,?)",
                (name, generate_password_hash(password))
            )
            session["uid"] = cur.lastrowid

        return jsonify(ok=True)

    except sqlite3.IntegrityError:
        return jsonify(error="Username আগে থেকেই আছে"), 409


@app.route("/api/login", methods=["POST"])
def login():
    data = request.json or {}

    with connect() as db:
        u = db.execute(
            "SELECT * FROM users WHERE username=?",
            (data.get("username"),)
        ).fetchone()

    if not u or not check_password_hash(
        u["password"], str(data.get("password", ""))
    ):
        return jsonify(error="Login ভুল হয়েছে"), 401

    session["uid"] = u["id"]
    return jsonify(ok=True)


@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify(ok=True)


@app.route("/api/state")
def state():
    settle()
    current = user()

    with connect() as db:
        r = db.execute(
            "SELECT * FROM rounds ORDER BY id DESC LIMIT 1"
        ).fetchone()

        history = db.execute(
            """SELECT period,number,color,end_time
            FROM rounds WHERE revealed=1
            ORDER BY id DESC LIMIT 20"""
        ).fetchall()

    return jsonify(
        user=current,
        period=r["period"],
        seconds=max(0, int(r["end_time"] - time.time())),
        history=[dict(x) for x in history]
    )


@app.route("/api/guess", methods=["POST"])
def guess():
    current = user()

    if not current:
        return jsonify(error="আগে Login করো"), 401

    color = (request.json or {}).get("guess")

    if color not in ("Red", "Green", "Violet"):
        return jsonify(error="Invalid colour"), 400

    settle()

    with connect() as db:
        r = db.execute(
            "SELECT * FROM rounds ORDER BY id DESC LIMIT 1"
        ).fetchone()

        try:
            db.execute(
                "INSERT INTO guesses(user_id,round_id,guess) VALUES(?,?,?)",
                (current["id"], r["id"], color)
            )
        except sqlite3.IntegrityError:
            return jsonify(error="এই রাউন্ডে আগেই guess দিয়েছ"), 409

    return jsonify(ok=True)


@app.route("/api/admin/preview")
def admin_preview():
    current = user()

    if not current or not current["admin"]:
        return jsonify(error="Admin only"), 403

    settle()

    with connect() as db:
        r = db.execute(
            "SELECT * FROM rounds ORDER BY id DESC LIMIT 1"
        ).fetchone()

    return jsonify(
        period=r["period"],
        number=r["number"],
        color=r["color"]
    )


setup()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
