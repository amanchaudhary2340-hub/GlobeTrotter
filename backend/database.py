import sqlite3
import os
from pathlib import Path

DB_PATH = os.environ.get("DB_PATH", str(Path(__file__).parent.parent / "globetrotter.db"))

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    return conn

def init_db():
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.executescript("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        avatar_url TEXT,
        bio TEXT DEFAULT '',
        currency TEXT DEFAULT 'USD',
        language TEXT DEFAULT 'English',
        travel_style TEXT DEFAULT 'Balanced',
        is_admin INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS cities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        country TEXT NOT NULL,
        region TEXT NOT NULL,
        cost_index INTEGER NOT NULL DEFAULT 2, -- 1: Budget, 2: Moderate, 3: Luxury
        popularity_score REAL DEFAULT 4.5,
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        image_url TEXT,
        description TEXT,
        avg_daily_cost REAL DEFAULT 120.0
    );

    CREATE TABLE IF NOT EXISTS trips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        description TEXT DEFAULT '',
        cover_photo TEXT,
        target_budget REAL DEFAULT 0.0,
        is_public INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS stops (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
        city_id INTEGER NOT NULL REFERENCES cities(id) ON DELETE RESTRICT,
        arrival_date TEXT NOT NULL,
        departure_date TEXT NOT NULL,
        order_index INTEGER NOT NULL,
        transport_mode TEXT DEFAULT 'Flight',
        transport_cost REAL DEFAULT 0.0,
        accommodation_cost REAL DEFAULT 0.0,
        notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS activities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        stop_id INTEGER REFERENCES stops(id) ON DELETE CASCADE,
        city_id INTEGER REFERENCES cities(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        category TEXT NOT NULL, -- Sightseeing, Food & Dining, Adventure, Culture & History, Nature, Nightlife
        cost REAL DEFAULT 0.0,
        duration_hours REAL DEFAULT 2.0,
        day_number INTEGER DEFAULT 1,
        time_slot TEXT DEFAULT 'Morning', -- Morning, Afternoon, Evening, Night
        description TEXT DEFAULT '',
        image_url TEXT,
        rating REAL DEFAULT 4.8
    );

    CREATE TABLE IF NOT EXISTS budget_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
        category TEXT NOT NULL, -- transport, stay, activities, meals, misc
        title TEXT NOT NULL,
        amount REAL NOT NULL,
        notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS saved_destinations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        city_id INTEGER NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, city_id)
    );

    CREATE INDEX IF NOT EXISTS idx_trips_user ON trips(user_id);
    CREATE INDEX IF NOT EXISTS idx_stops_trip ON stops(trip_id);
    CREATE INDEX IF NOT EXISTS idx_activities_stop ON activities(stop_id);
    CREATE INDEX IF NOT EXISTS idx_activities_city ON activities(city_id);
    CREATE INDEX IF NOT EXISTS idx_budget_trip ON budget_items(trip_id);
    """)
    conn.commit()
    conn.close()

if __name__ == "__main__":
    init_db()
    print(f"Database initialized at {DB_PATH}")
