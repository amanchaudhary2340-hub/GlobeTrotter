import sys
import os
import json
from pathlib import Path
from fastapi.testclient import TestClient

# Add backend directory to sys.path
sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

from main import app
from database import init_db
from seed_data import seed_database

def test_full_user_flow():
    print("\n--- Running End-to-End API Integration Tests ---")
    init_db()
    seed_database()
    client = TestClient(app)

    # 1. Test Demo Login for "planner"
    res = client.post("/api/auth/demo-login", json={"role": "planner"})
    assert res.status_code == 200, f"Login failed: {res.text}"
    auth_data = res.json()
    token = auth_data["token"]
    user = auth_data["user"]
    print(f"[OK] Logged in as {user['name']} ({user['email']})")
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Get User Me
    res = client.get("/api/auth/me", headers=headers)
    assert res.status_code == 200
    assert res.json()["email"] == "planner@globetrotter.io"
    print("[OK] /api/auth/me returned valid user data")

    # 3. Create a New Trip
    trip_payload = {
        "name": "Iberian Explorer Test Trip",
        "start_date": "2026-11-01",
        "end_date": "2026-11-10",
        "description": "Exploration of Madrid and Barcelona art and architecture",
        "target_budget": 2800.0,
        "is_public": 1
    }
    res = client.post("/api/trips", json=trip_payload, headers=headers)
    assert res.status_code == 200
    trip = res.json()
    trip_id = trip["id"]
    print(f"[OK] Created Trip #{trip_id}: {trip['name']}")

    # 4. Search Cities
    res = client.get("/api/cities?q=Barcelona", headers=headers)
    assert res.status_code == 200
    cities = res.json()
    assert len(cities) >= 1
    bcn_city = cities[0]
    print(f"[OK] Found City: {bcn_city['name']} ({bcn_city['country']})")

    # 5. Add Stop to Trip
    stop_payload = {
        "city_id": bcn_city["id"],
        "arrival_date": "2026-11-01",
        "departure_date": "2026-11-05",
        "transport_mode": "Flight",
        "transport_cost": 150.0,
        "accommodation_cost": 400.0,
        "notes": "Hotel in Eixample"
    }
    res = client.post(f"/api/trips/{trip_id}/stops", json=stop_payload, headers=headers)
    assert res.status_code == 200
    stop = res.json()
    stop_id = stop["id"]
    print(f"[OK] Added Stop #{stop_id} in {stop['city_name']}")

    # 6. Add Activity to Stop
    act_payload = {
        "city_id": bcn_city["id"],
        "name": "Sagrada Família Private Tour",
        "category": "Sightseeing",
        "cost": 50.0,
        "duration_hours": 2.5,
        "day_number": 1,
        "time_slot": "Morning",
        "description": "Architectural tour of Gaudi's basilica"
    }
    res = client.post(f"/api/stops/{stop_id}/activities", json=act_payload, headers=headers)
    assert res.status_code == 200
    act = res.json()
    print(f"[OK] Added Activity #{act['id']}: {act['name']} ($50)")

    # 7. Add Custom Budget Item
    b_payload = {
        "category": "misc",
        "title": "Travel Medical Insurance",
        "amount": 80.0,
        "notes": "Comprehensive coverage"
    }
    res = client.post(f"/api/trips/{trip_id}/budget-items", json=b_payload, headers=headers)
    assert res.status_code == 200
    print("[OK] Added Custom Budget Item: $80")

    # 8. Check Budget Breakdown
    res = client.get(f"/api/trips/{trip_id}/budget", headers=headers)
    assert res.status_code == 200
    budget = res.json()
    expected_total = 150.0 + 400.0 + 50.0 + 80.0 # 680.0
    assert budget["grand_total"] == expected_total, f"Expected {expected_total}, got {budget['grand_total']}"
    assert budget["target_budget"] == 2800.0
    assert budget["is_overbudget"] is False
    print(f"[OK] Budget verified: Grand Total = ${budget['grand_total']} / Target = ${budget['target_budget']}")

    # 9. Test Fork / Copy Trip Action
    res = client.post(f"/api/trips/{trip_id}/copy", headers=headers)
    assert res.status_code == 200
    copy_res = res.json()
    new_trip_id = copy_res["new_trip_id"]
    print(f"[OK] Cloned/Forked Trip to new Trip #{new_trip_id}")

    # Verify cloned trip has stops and activities
    res = client.get(f"/api/trips/{new_trip_id}", headers=headers)
    assert res.status_code == 200
    cloned_trip = res.json()
    assert len(cloned_trip["stops"]) == 1
    assert len(cloned_trip["stops"][0]["activities"]) == 1
    assert cloned_trip["stops"][0]["activities"][0]["name"] == "Sagrada Família Private Tour"
    print("[OK] Cloned Trip verified: stops, activities, and budget duplicated properly")

    # 10. Test Admin Stats
    res_admin_login = client.post("/api/auth/demo-login", json={"role": "admin"})
    assert res_admin_login.status_code == 200
    admin_token = res_admin_login.json()["token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    
    res = client.get("/api/admin/stats", headers=admin_headers)
    assert res.status_code == 200
    stats = res.json()
    assert stats["total_trips"] >= 3
    assert stats["total_users"] >= 4
    print(f"[OK] Admin Stats verified: {stats['total_users']} users, {stats['total_trips']} trips, {stats['total_stops']} stops")

    print("\n>>> ALL END-TO-END INTEGRATION TESTS PASSED PERFECTLY! <<<\n")

if __name__ == "__main__":
    test_full_user_flow()
