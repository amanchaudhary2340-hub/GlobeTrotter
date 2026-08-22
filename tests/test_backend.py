import sys
import os
from pathlib import Path

# Add backend directory to sys.path
sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

import database
import auth
from database import get_db, init_db
from seed_data import seed_database

def test_database_and_cascades():
    print("Testing DB initialization and foreign key constraints...")
    init_db()
    seed_database()
    conn = get_db()
    cursor = conn.cursor()
    
    # Verify tables
    cursor.execute("SELECT count(*) as cnt FROM users")
    user_count = cursor.fetchone()["cnt"]
    assert user_count >= 4, f"Expected at least 4 users, got {user_count}"
    
    cursor.execute("SELECT count(*) as cnt FROM cities")
    city_count = cursor.fetchone()["cnt"]
    assert city_count >= 10, f"Expected at least 10 cities, got {city_count}"
    
    # Test cascade delete
    # Create test user, test trip, test stop, test activity
    pwd_hash = auth.hash_password("secret123")
    cursor.execute("INSERT INTO users (name, email, password_hash) VALUES ('Test Cascade', 'cascade@test.com', ?)", (pwd_hash,))
    u_id = cursor.lastrowid
    
    cursor.execute("INSERT INTO trips (user_id, name, start_date, end_date) VALUES (?, 'Cascade Trip', '2026-08-01', '2026-08-05')", (u_id,))
    t_id = cursor.lastrowid
    
    cursor.execute("SELECT id FROM cities LIMIT 1")
    c_id = cursor.fetchone()["id"]
    
    cursor.execute("INSERT INTO stops (trip_id, city_id, arrival_date, departure_date, order_index) VALUES (?, ?, '2026-08-01', '2026-08-05', 1)", (t_id, c_id))
    s_id = cursor.lastrowid
    
    cursor.execute("INSERT INTO activities (stop_id, city_id, name, category, cost) VALUES (?, ?, 'Test Act', 'Sightseeing', 25.0)", (s_id, c_id))
    a_id = cursor.lastrowid
    
    cursor.execute("INSERT INTO budget_items (trip_id, category, title, amount) VALUES (?, 'transport', 'Bus pass', 15.0)", (t_id,))
    b_id = cursor.lastrowid
    
    conn.commit()
    
    # Now delete the trip and verify stops, activities, and budget items are cascaded
    cursor.execute("DELETE FROM trips WHERE id = ?", (t_id,))
    conn.commit()
    
    cursor.execute("SELECT COUNT(*) as cnt FROM stops WHERE id = ?", (s_id,))
    assert cursor.fetchone()["cnt"] == 0, "Cascade failed: stop was not deleted"
    
    cursor.execute("SELECT COUNT(*) as cnt FROM activities WHERE id = ?", (a_id,))
    assert cursor.fetchone()["cnt"] == 0, "Cascade failed: activity was not deleted"
    
    cursor.execute("SELECT COUNT(*) as cnt FROM budget_items WHERE id = ?", (b_id,))
    assert cursor.fetchone()["cnt"] == 0, "Cascade failed: budget item was not deleted"
    
    # Clean up test user
    cursor.execute("DELETE FROM users WHERE id = ?", (u_id,))
    conn.commit()
    conn.close()
    print("Database & cascade delete tests PASSED!")

def test_auth():
    print("Testing password hashing and verification...")
    pwd = "MySecretPassword123!"
    h = auth.hash_password(pwd)
    assert auth.verify_password(h, pwd) is True
    assert auth.verify_password(h, "wrong") is False
    print("Auth tests PASSED!")

if __name__ == "__main__":
    test_auth()
    test_database_and_cascades()
    print("ALL TESTS PASSED SUCCESSFULLY!")
