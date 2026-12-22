import os
import sqlite3
from datetime import datetime
from flask import Flask, jsonify, render_template, request

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if os.environ.get("VERCEL"):
    DB_PATH = "/tmp/database.db"
else:
    DB_PATH = os.path.join(BASE_DIR, "database.db")

app = Flask(
    __name__,
    template_folder=os.path.join(BASE_DIR, "templates"),
    static_folder=os.path.join(BASE_DIR, "static"),
)

TOTAL_LEVELS = 16


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    cur = conn.cursor()

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS player_profile (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            total_coins INTEGER NOT NULL DEFAULT 0,
            high_score INTEGER NOT NULL DEFAULT 0,
            total_distance INTEGER NOT NULL DEFAULT 0,
            total_rescues INTEGER NOT NULL DEFAULT 0,
            total_rings INTEGER NOT NULL DEFAULT 0,
            selected_level INTEGER NOT NULL DEFAULT 1,
            sound_enabled INTEGER NOT NULL DEFAULT 1,
            music_enabled INTEGER NOT NULL DEFAULT 1,
            control_mode TEXT NOT NULL DEFAULT 'both',
            graphics_quality TEXT NOT NULL DEFAULT 'high',
            selected_character TEXT NOT NULL DEFAULT 'alex',
            selected_aircraft TEXT NOT NULL DEFAULT 'old_plane',
            story_seen INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
        )
        """
    )

    # Non-destructive migration for existing databases
    existing_cols = [r["name"] for r in cur.execute("PRAGMA table_info(player_profile)").fetchall()]
    if "selected_character" not in existing_cols:
        cur.execute("ALTER TABLE player_profile ADD COLUMN selected_character TEXT NOT NULL DEFAULT 'alex'")
    if "selected_aircraft" not in existing_cols:
        cur.execute("ALTER TABLE player_profile ADD COLUMN selected_aircraft TEXT NOT NULL DEFAULT 'old_plane'")
    if "story_seen" not in existing_cols:
        cur.execute("ALTER TABLE player_profile ADD COLUMN story_seen INTEGER NOT NULL DEFAULT 0")

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS level_progress (
            level_id INTEGER PRIMARY KEY,
            unlocked INTEGER NOT NULL DEFAULT 0,
            completed INTEGER NOT NULL DEFAULT 0,
            best_score INTEGER NOT NULL DEFAULT 0,
            best_stars INTEGER NOT NULL DEFAULT 0,
            best_distance INTEGER NOT NULL DEFAULT 0,
            play_count INTEGER NOT NULL DEFAULT 0
        )
        """
    )

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS run_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            level_id INTEGER NOT NULL,
            score INTEGER NOT NULL,
            coins_collected INTEGER NOT NULL,
            distance INTEGER NOT NULL,
            rescues INTEGER NOT NULL,
            rings_passed INTEGER NOT NULL,
            completed INTEGER NOT NULL,
            stars INTEGER NOT NULL,
            reason TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )

    now = datetime.utcnow().isoformat()
    cur.execute("SELECT id FROM player_profile WHERE id = 1")
    if not cur.fetchone():
        cur.execute(
            """
            INSERT INTO player_profile (
                id, total_coins, high_score, total_distance, total_rescues,
                total_rings, selected_level, sound_enabled, music_enabled,
                control_mode, graphics_quality, updated_at
            ) VALUES (1, 0, 0, 0, 0, 0, 1, 1, 1, 'both', 'high', ?)
            """,
            (now,),
        )

    for lvl in range(1, TOTAL_LEVELS + 1):
        cur.execute("SELECT level_id FROM level_progress WHERE level_id = ?", (lvl,))
        if not cur.fetchone():
            cur.execute(
                """
                INSERT INTO level_progress (
                    level_id, unlocked, completed, best_score, best_stars, best_distance, play_count
                ) VALUES (?, 1, 0, 0, 0, 0, 0)
                """,
                (lvl,),
            )
        else:
            # Ensure all 16 levels across Chapter 1 & Chapter 2 are unlocked
            cur.execute("UPDATE level_progress SET unlocked = 1 WHERE level_id = ?", (lvl,))

    conn.commit()
    conn.close()


VALID_CHARACTERS = ("alex", "emma", "ryan", "sophia")
VALID_AIRCRAFT = ("old_plane", "private_jet", "futuristic_jet", "shadow_aircraft")


def compute_unlocked_aircraft(completed_levels, total_coins):
    unlocked = ["old_plane"]
    if completed_levels >= 2 or total_coins >= 300:
        unlocked.append("private_jet")
    if completed_levels >= 5 or total_coins >= 700:
        unlocked.append("futuristic_jet")
    if completed_levels >= 8 or total_coins >= 1200:
        unlocked.append("shadow_aircraft")
    return unlocked


def serialize_progress(conn):
    cur = conn.cursor()
    cur.execute("SELECT * FROM player_profile WHERE id = 1")
    profile_row = cur.fetchone()
    cur.execute("SELECT * FROM level_progress ORDER BY level_id ASC")
    lvl_rows = cur.fetchall()
    completed_count = sum(1 for r in lvl_rows if r["completed"])
    unlocked_aircraft = compute_unlocked_aircraft(completed_count, profile_row["total_coins"])
    sel_char = profile_row["selected_character"] if "selected_character" in profile_row.keys() else "alex"
    sel_air = profile_row["selected_aircraft"] if "selected_aircraft" in profile_row.keys() else "old_plane"
    if sel_air not in unlocked_aircraft:
        sel_air = "old_plane"
    story_seen = bool(profile_row["story_seen"]) if "story_seen" in profile_row.keys() else False

    profile = {
        "totalCoins": profile_row["total_coins"],
        "highScore": profile_row["high_score"],
        "totalDistance": profile_row["total_distance"],
        "totalRescues": profile_row["total_rescues"],
        "totalRings": profile_row["total_rings"],
        "selectedLevel": profile_row["selected_level"],
        "soundEnabled": bool(profile_row["sound_enabled"]),
        "musicEnabled": bool(profile_row["music_enabled"]),
        "controlMode": profile_row["control_mode"],
        "graphicsQuality": profile_row["graphics_quality"],
        "selectedCharacter": sel_char if sel_char in VALID_CHARACTERS else "alex",
        "selectedAircraft": sel_air,
        "unlockedAircraft": unlocked_aircraft,
        "storySeen": story_seen,
    }

    levels = []
    for row in lvl_rows:
        levels.append(
            {
                "levelId": row["level_id"],
                "unlocked": bool(row["unlocked"]),
                "completed": bool(row["completed"]),
                "bestScore": row["best_score"],
                "bestStars": row["best_stars"],
                "bestDistance": row["best_distance"],
                "playCount": row["play_count"],
            }
        )

    cur.execute(
        """
        SELECT level_id, score, coins_collected, distance, rescues, rings_passed, completed, stars, created_at
        FROM run_history
        ORDER BY score DESC
        LIMIT 8
        """
    )
    top_runs = [
        {
            "levelId": r["level_id"],
            "score": r["score"],
            "coins": r["coins_collected"],
            "distance": r["distance"],
            "rescues": r["rescues"],
            "rings": r["rings_passed"],
            "completed": bool(r["completed"]),
            "stars": r["stars"],
            "createdAt": r["created_at"],
        }
        for r in cur.fetchall()
    ]

    return {"profile": profile, "levels": levels, "topRuns": top_runs}


@app.route("/")
def index():
    return render_template("game.html")


@app.route("/api/progress", methods=["GET"])
def api_get_progress():
    conn = get_db()
    data = serialize_progress(conn)
    conn.close()
    return jsonify(data)


@app.route("/api/run", methods=["POST"])
def api_save_run():
    payload = request.get_json(silent=True) or {}
    level_id = max(1, min(TOTAL_LEVELS, int(payload.get("levelId", 1))))
    score = max(0, int(payload.get("score", 0)))
    coins = max(0, int(payload.get("coins", 0)))
    bonus_coins = max(0, int(payload.get("bonusCoins", 0)))
    distance = max(0, int(payload.get("distance", 0)))
    rescues = max(0, int(payload.get("rescues", 0)))
    rings = max(0, int(payload.get("rings", 0)))
    completed = bool(payload.get("completed", False))
    stars = max(0, min(3, int(payload.get("stars", 0))))
    reason = str(payload.get("reason", "completed" if completed else "gameover"))[:40]
    now = datetime.utcnow().isoformat()

    conn = get_db()
    cur = conn.cursor()

    cur.execute(
        """
        INSERT INTO run_history (
            level_id, score, coins_collected, distance, rescues, rings_passed,
            completed, stars, reason, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (level_id, score, coins + bonus_coins, distance, rescues, rings, 1 if completed else 0, stars, reason, now),
    )

    cur.execute("SELECT * FROM player_profile WHERE id = 1")
    prof = cur.fetchone()
    new_coins = prof["total_coins"] + coins + bonus_coins
    new_high = max(prof["high_score"], score)
    new_dist = prof["total_distance"] + distance
    new_rescues = prof["total_rescues"] + rescues
    new_rings = prof["total_rings"] + rings
    next_selected = min(TOTAL_LEVELS, level_id + 1) if completed else level_id

    cur.execute(
        """
        UPDATE player_profile
        SET total_coins = ?, high_score = ?, total_distance = ?,
            total_rescues = ?, total_rings = ?, selected_level = ?, updated_at = ?
        WHERE id = 1
        """,
        (new_coins, new_high, new_dist, new_rescues, new_rings, next_selected, now),
    )

    cur.execute("SELECT * FROM level_progress WHERE level_id = ?", (level_id,))
    lvl = cur.fetchone()
    cur.execute(
        """
        UPDATE level_progress
        SET completed = ?, best_score = ?, best_stars = ?, best_distance = ?, play_count = ?
        WHERE level_id = ?
        """,
        (
            1 if (lvl["completed"] or completed) else 0,
            max(lvl["best_score"], score),
            max(lvl["best_stars"], stars if completed else 0),
            max(lvl["best_distance"], distance),
            lvl["play_count"] + 1,
            level_id,
        ),
    )

    if completed and level_id < TOTAL_LEVELS:
        cur.execute(
            "UPDATE level_progress SET unlocked = 1 WHERE level_id = ?",
            (level_id + 1,),
        )

    conn.commit()
    data = serialize_progress(conn)
    conn.close()
    return jsonify({"ok": True, **data})


@app.route("/api/settings", methods=["POST"])
def api_save_settings():
    payload = request.get_json(silent=True) or {}
    now = datetime.utcnow().isoformat()
    conn = get_db()
    cur = conn.cursor()

    cur.execute("SELECT * FROM player_profile WHERE id = 1")
    prof = cur.fetchone()

    sound = 1 if payload.get("soundEnabled", bool(prof["sound_enabled"])) else 0
    music = 1 if payload.get("musicEnabled", bool(prof["music_enabled"])) else 0
    control = str(payload.get("controlMode", prof["control_mode"]))
    if control not in ("both", "arrows", "wasd", "touch"):
        control = "both"
    quality = str(payload.get("graphicsQuality", prof["graphics_quality"]))
    if quality not in ("high", "medium", "low"):
        quality = "high"
    selected = max(1, min(TOTAL_LEVELS, int(payload.get("selectedLevel", prof["selected_level"]))))
    sel_char = str(payload.get("selectedCharacter", prof["selected_character"]))
    if sel_char not in VALID_CHARACTERS:
        sel_char = "alex"
    sel_air = str(payload.get("selectedAircraft", prof["selected_aircraft"]))
    if sel_air not in VALID_AIRCRAFT:
        sel_air = "old_plane"
    story_seen = 1 if payload.get("storySeen", bool(prof["story_seen"])) else 0

    cur.execute(
        """
        UPDATE player_profile
        SET sound_enabled = ?, music_enabled = ?, control_mode = ?,
            graphics_quality = ?, selected_level = ?,
            selected_character = ?, selected_aircraft = ?, story_seen = ?,
            updated_at = ?
        WHERE id = 1
        """,
        (sound, music, control, quality, selected, sel_char, sel_air, story_seen, now),
    )
    conn.commit()
    data = serialize_progress(conn)
    conn.close()
    return jsonify({"ok": True, **data})


@app.route("/api/reset", methods=["POST"])
def api_reset_progress():
    now = datetime.utcnow().isoformat()
    conn = get_db()
    cur = conn.cursor()
    cur.execute("DELETE FROM run_history")
    cur.execute(
        """
        UPDATE player_profile
        SET total_coins = 0, high_score = 0, total_distance = 0,
            total_rescues = 0, total_rings = 0, selected_level = 1,
            sound_enabled = 1, music_enabled = 1, control_mode = 'both',
            graphics_quality = 'high', selected_character = 'alex',
            selected_aircraft = 'old_plane', story_seen = 0, updated_at = ?
        WHERE id = 1
        """,
        (now,),
    )
    for lvl in range(1, TOTAL_LEVELS + 1):
        cur.execute(
            """
            INSERT OR REPLACE INTO level_progress (
                level_id, unlocked, completed, best_score, best_stars, best_distance, play_count
            ) VALUES (?, 1, 0, 0, 0, 0, 0)
            """,
            (lvl,),
        )
    conn.commit()
    data = serialize_progress(conn)
    conn.close()
    return jsonify({"ok": True, **data})


init_db()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5050, debug=False)
