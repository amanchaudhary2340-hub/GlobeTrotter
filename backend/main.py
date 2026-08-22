import os
import sqlite3
from typing import Optional, List, Dict, Any
from pathlib import Path
from fastapi import FastAPI, HTTPException, Header, Depends, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, EmailStr

from database import get_db, init_db
from auth import (
    hash_password,
    verify_password,
    create_session,
    get_user_id_from_token,
    delete_session
)
from seed_data import seed_database

app = FastAPI(title="GlobeTrotter API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Startup event: Initialize DB and seeds
@app.on_event("startup")
def on_startup():
    init_db()
    seed_database()

# ----------------- Auth Dependencies -----------------
def get_current_user_optional(authorization: Optional[str] = Header(None)) -> Optional[Dict[str, Any]]:
    if not authorization:
        return None
    token = authorization.replace("Bearer ", "").strip()
    user_id = get_user_id_from_token(token)
    if not user_id:
        return None
    
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, email, avatar_url, bio, currency, language, travel_style, is_admin FROM users WHERE id = ?", (user_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        return dict(row)
    return None

def get_current_user(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    user = get_current_user_optional(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    return user

def get_admin_user(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if not current_user.get("is_admin"):
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

# ----------------- Pydantic Models -----------------
class SignupRequest(BaseModel):
    name: str
    email: str
    password: str
    avatar_url: Optional[str] = "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80"
    currency: Optional[str] = "USD"
    language: Optional[str] = "English"
    travel_style: Optional[str] = "Balanced"

class LoginRequest(BaseModel):
    email: str
    password: str

class DemoLoginRequest(BaseModel):
    role: str # 'planner' | 'explorer' | 'sharer' | 'admin'

class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = None
    avatar_url: Optional[str] = None
    bio: Optional[str] = None
    currency: Optional[str] = None
    language: Optional[str] = None
    travel_style: Optional[str] = None

class TripCreateRequest(BaseModel):
    name: str
    start_date: str
    end_date: str
    description: Optional[str] = ""
    cover_photo: Optional[str] = "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1200&q=80"
    target_budget: Optional[float] = 0.0
    is_public: Optional[int] = 0

class TripUpdateRequest(BaseModel):
    name: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    description: Optional[str] = None
    cover_photo: Optional[str] = None
    target_budget: Optional[float] = None
    is_public: Optional[int] = None

class StopCreateRequest(BaseModel):
    city_id: int
    arrival_date: str
    departure_date: str
    order_index: Optional[int] = None
    transport_mode: Optional[str] = "Flight"
    transport_cost: Optional[float] = 0.0
    accommodation_cost: Optional[float] = 0.0
    notes: Optional[str] = ""

class StopUpdateRequest(BaseModel):
    arrival_date: Optional[str] = None
    departure_date: Optional[str] = None
    transport_mode: Optional[str] = None
    transport_cost: Optional[float] = None
    accommodation_cost: Optional[float] = None
    notes: Optional[str] = None

class StopReorderRequest(BaseModel):
    stop_ids: List[int]

class ActivityCreateRequest(BaseModel):
    city_id: Optional[int] = None
    name: str
    category: str
    cost: Optional[float] = 0.0
    duration_hours: Optional[float] = 2.0
    day_number: Optional[int] = 1
    time_slot: Optional[str] = "Morning"
    description: Optional[str] = ""
    image_url: Optional[str] = "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=800&q=80"
    rating: Optional[float] = 4.8

class ActivityUpdateRequest(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    cost: Optional[float] = None
    duration_hours: Optional[float] = None
    day_number: Optional[int] = None
    time_slot: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    stop_id: Optional[int] = None

class BudgetItemCreateRequest(BaseModel):
    category: str # transport, stay, activities, meals, misc
    title: str
    amount: float
    notes: Optional[str] = ""

# ----------------- 1. Auth Endpoints -----------------
@app.post("/api/auth/signup")
def signup(req: SignupRequest):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM users WHERE email = ?", (req.email,))
    if cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=400, detail="An account with this email already exists.")
    
    pwd_hash = hash_password(req.password)
    cursor.execute("""
        INSERT INTO users (name, email, password_hash, avatar_url, currency, language, travel_style)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (req.name, req.email, pwd_hash, req.avatar_url, req.currency, req.language, req.travel_style))
    user_id = cursor.lastrowid
    conn.commit()
    conn.close()
    
    token = create_session(user_id)
    return {
        "token": token,
        "user": {
            "id": user_id,
            "name": req.name,
            "email": req.email,
            "avatar_url": req.avatar_url,
            "currency": req.currency,
            "language": req.language,
            "travel_style": req.travel_style,
            "is_admin": 0
        }
    }

@app.post("/api/auth/login")
def login(req: LoginRequest):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (req.email,))
    user = cursor.fetchone()
    conn.close()
    
    if not user or not verify_password(user["password_hash"], req.password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    
    token = create_session(user["id"])
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "avatar_url": user["avatar_url"],
            "bio": user["bio"],
            "currency": user["currency"],
            "language": user["language"],
            "travel_style": user["travel_style"],
            "is_admin": user["is_admin"]
        }
    }

@app.post("/api/auth/demo-login")
def demo_login(req: DemoLoginRequest):
    email_map = {
        "planner": "planner@globetrotter.io",
        "explorer": "explorer@globetrotter.io",
        "sharer": "sharer@globetrotter.io",
        "admin": "admin@globetrotter.io"
    }
    target_email = email_map.get(req.role.lower())
    if not target_email:
        raise HTTPException(status_code=400, detail="Invalid demo role")
    
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (target_email,))
    user = cursor.fetchone()
    conn.close()
    
    if not user:
        raise HTTPException(status_code=404, detail="Demo user not found")
    
    token = create_session(user["id"])
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "avatar_url": user["avatar_url"],
            "bio": user["bio"],
            "currency": user["currency"],
            "language": user["language"],
            "travel_style": user["travel_style"],
            "is_admin": user["is_admin"]
        }
    }

@app.get("/api/auth/me")
def get_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) as cnt FROM trips WHERE user_id = ?", (current_user["id"],))
    trips_count = cursor.fetchone()["cnt"]
    cursor.execute("SELECT COUNT(*) as cnt FROM saved_destinations WHERE user_id = ?", (current_user["id"],))
    saved_count = cursor.fetchone()["cnt"]
    conn.close()
    
    current_user["trips_count"] = trips_count
    current_user["saved_destinations_count"] = saved_count
    return current_user

@app.put("/api/auth/profile")
def update_profile(req: ProfileUpdateRequest, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    
    fields = []
    vals = []
    if req.name is not None:
        fields.append("name = ?")
        vals.append(req.name)
    if req.avatar_url is not None:
        fields.append("avatar_url = ?")
        vals.append(req.avatar_url)
    if req.bio is not None:
        fields.append("bio = ?")
        vals.append(req.bio)
    if req.currency is not None:
        fields.append("currency = ?")
        vals.append(req.currency)
    if req.language is not None:
        fields.append("language = ?")
        vals.append(req.language)
    if req.travel_style is not None:
        fields.append("travel_style = ?")
        vals.append(req.travel_style)
    
    if fields:
        vals.append(current_user["id"])
        cursor.execute(f"UPDATE users SET {', '.join(fields)} WHERE id = ?", vals)
        conn.commit()
    
    cursor.execute("SELECT id, name, email, avatar_url, bio, currency, language, travel_style, is_admin FROM users WHERE id = ?", (current_user["id"],))
    updated_user = dict(cursor.fetchone())
    conn.close()
    return updated_user

@app.delete("/api/auth/account")
def delete_account(current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM users WHERE id = ?", (current_user["id"],))
    conn.commit()
    conn.close()
    return {"message": "Account successfully deleted"}

# ----------------- 2. Trips Endpoints -----------------
@app.get("/api/trips")
def list_trips(filter: Optional[str] = "all", current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    
    query = """
        SELECT t.*, 
               (SELECT COUNT(*) FROM stops s WHERE s.trip_id = t.id) as stop_count,
               (SELECT COUNT(*) FROM activities a JOIN stops s ON a.stop_id = s.id WHERE s.trip_id = t.id) as activity_count,
               (SELECT COALESCE(SUM(s.transport_cost + s.accommodation_cost), 0) FROM stops s WHERE s.trip_id = t.id) +
               (SELECT COALESCE(SUM(a.cost), 0) FROM activities a JOIN stops s ON a.stop_id = s.id WHERE s.trip_id = t.id) +
               (SELECT COALESCE(SUM(b.amount), 0) FROM budget_items b WHERE b.trip_id = t.id) as total_estimated_cost
        FROM trips t
        WHERE t.user_id = ?
    """
    params = [current_user["id"]]
    
    if filter == "public":
        query += " AND t.is_public = 1"
    
    query += " ORDER BY t.created_at DESC"
    cursor.execute(query, params)
    trips = [dict(row) for row in cursor.fetchall()]
    
    # Enrich with city names summary
    for t in trips:
        cursor.execute("""
            SELECT c.name, c.country FROM stops s
            JOIN cities c ON s.city_id = c.id
            WHERE s.trip_id = ?
            ORDER BY s.order_index ASC
        """, (t["id"],))
        cities = [f"{row['name']}, {row['country']}" for row in cursor.fetchall()]
        t["destinations"] = cities
    
    conn.close()
    return trips

@app.post("/api/trips")
def create_trip(req: TripCreateRequest, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO trips (user_id, name, start_date, end_date, description, cover_photo, target_budget, is_public)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, (current_user["id"], req.name, req.start_date, req.end_date, req.description, req.cover_photo, req.target_budget, req.is_public))
    trip_id = cursor.lastrowid
    conn.commit()
    
    cursor.execute("SELECT * FROM trips WHERE id = ?", (trip_id,))
    new_trip = dict(cursor.fetchone())
    conn.close()
    return new_trip

@app.get("/api/trips/{trip_id}")
def get_trip_detail(trip_id: int, current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)):
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute("SELECT * FROM trips WHERE id = ?", (trip_id,))
    trip_row = cursor.fetchone()
    if not trip_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Trip not found")
    
    trip = dict(trip_row)
    
    # Permission check: if private, must be owner or admin
    is_owner = current_user and current_user["id"] == trip["user_id"]
    is_admin = current_user and current_user.get("is_admin", 0) == 1
    if not trip["is_public"] and not (is_owner or is_admin):
        conn.close()
        raise HTTPException(status_code=403, detail="This trip is private.")
    
    # Fetch owner info
    cursor.execute("SELECT id, name, avatar_url, travel_style FROM users WHERE id = ?", (trip["user_id"],))
    trip["owner"] = dict(cursor.fetchone() or {})
    trip["is_owner"] = is_owner
    
    # Fetch stops ordered
    cursor.execute("""
        SELECT s.*, c.name as city_name, c.country as city_country, c.region as city_region,
               c.cost_index, c.popularity_score, c.lat as city_lat, c.lng as city_lng,
               c.image_url as city_image, c.description as city_desc, c.avg_daily_cost
        FROM stops s
        JOIN cities c ON s.city_id = c.id
        WHERE s.trip_id = ?
        ORDER BY s.order_index ASC
    """, (trip_id,))
    stops = [dict(s) for s in cursor.fetchall()]
    
    # Fetch activities for each stop
    for s in stops:
        cursor.execute("""
            SELECT * FROM activities
            WHERE stop_id = ?
            ORDER BY day_number ASC, 
                     CASE time_slot 
                         WHEN 'Morning' THEN 1 
                         WHEN 'Afternoon' THEN 2 
                         WHEN 'Evening' THEN 3 
                         WHEN 'Night' THEN 4 
                         ELSE 5 
                     END ASC
        """, (s["id"],))
        s["activities"] = [dict(a) for a in cursor.fetchall()]
    
    trip["stops"] = stops
    
    # Fetch budget items
    cursor.execute("SELECT * FROM budget_items WHERE trip_id = ? ORDER BY id ASC", (trip_id,))
    trip["budget_items"] = [dict(b) for b in cursor.fetchall()]
    
    conn.close()
    return trip

@app.put("/api/trips/{trip_id}")
def update_trip(trip_id: int, req: TripUpdateRequest, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT user_id FROM trips WHERE id = ?", (trip_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Trip not found")
    if row["user_id"] != current_user["id"] and not current_user.get("is_admin"):
        conn.close()
        raise HTTPException(status_code=403, detail="Permission denied")
    
    fields = []
    vals = []
    if req.name is not None:
        fields.append("name = ?")
        vals.append(req.name)
    if req.start_date is not None:
        fields.append("start_date = ?")
        vals.append(req.start_date)
    if req.end_date is not None:
        fields.append("end_date = ?")
        vals.append(req.end_date)
    if req.description is not None:
        fields.append("description = ?")
        vals.append(req.description)
    if req.cover_photo is not None:
        fields.append("cover_photo = ?")
        vals.append(req.cover_photo)
    if req.target_budget is not None:
        fields.append("target_budget = ?")
        vals.append(req.target_budget)
    if req.is_public is not None:
        fields.append("is_public = ?")
        vals.append(req.is_public)
    
    if fields:
        fields.append("updated_at = CURRENT_TIMESTAMP")
        vals.append(trip_id)
        cursor.execute(f"UPDATE trips SET {', '.join(fields)} WHERE id = ?", vals)
        conn.commit()
    
    cursor.execute("SELECT * FROM trips WHERE id = ?", (trip_id,))
    updated = dict(cursor.fetchone())
    conn.close()
    return updated

@app.delete("/api/trips/{trip_id}")
def delete_trip(trip_id: int, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT user_id FROM trips WHERE id = ?", (trip_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Trip not found")
    if row["user_id"] != current_user["id"] and not current_user.get("is_admin"):
        conn.close()
        raise HTTPException(status_code=403, detail="Permission denied")
    
    cursor.execute("DELETE FROM trips WHERE id = ?", (trip_id,))
    conn.commit()
    conn.close()
    return {"message": "Trip deleted successfully"}

@app.post("/api/trips/{trip_id}/copy")
def copy_trip(trip_id: int, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute("SELECT * FROM trips WHERE id = ?", (trip_id,))
    orig_trip = cursor.fetchone()
    if not orig_trip:
        conn.close()
        raise HTTPException(status_code=404, detail="Trip not found")
    
    # Clone Trip
    new_name = f"Copy of {orig_trip['name']}"
    cursor.execute("""
        INSERT INTO trips (user_id, name, start_date, end_date, description, cover_photo, target_budget, is_public)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0)
    """, (current_user["id"], new_name, orig_trip["start_date"], orig_trip["end_date"], orig_trip["description"], orig_trip["cover_photo"], orig_trip["target_budget"]))
    new_trip_id = cursor.lastrowid
    
    # Clone Stops & Activities
    cursor.execute("SELECT * FROM stops WHERE trip_id = ? ORDER BY order_index ASC", (trip_id,))
    orig_stops = cursor.fetchall()
    
    for s in orig_stops:
        cursor.execute("""
            INSERT INTO stops (trip_id, city_id, arrival_date, departure_date, order_index, transport_mode, transport_cost, accommodation_cost, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (new_trip_id, s["city_id"], s["arrival_date"], s["departure_date"], s["order_index"], s["transport_mode"], s["transport_cost"], s["accommodation_cost"], s["notes"]))
        new_stop_id = cursor.lastrowid
        
        cursor.execute("SELECT * FROM activities WHERE stop_id = ?", (s["id"],))
        orig_acts = cursor.fetchall()
        for a in orig_acts:
            cursor.execute("""
                INSERT INTO activities (stop_id, city_id, name, category, cost, duration_hours, day_number, time_slot, description, image_url, rating)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (new_stop_id, a["city_id"], a["name"], a["category"], a["cost"], a["duration_hours"], a["day_number"], a["time_slot"], a["description"], a["image_url"], a["rating"]))
    
    # Clone Budget Items
    cursor.execute("SELECT * FROM budget_items WHERE trip_id = ?", (trip_id,))
    orig_budget = cursor.fetchall()
    for b in orig_budget:
        cursor.execute("""
            INSERT INTO budget_items (trip_id, category, title, amount, notes)
            VALUES (?, ?, ?, ?, ?)
        """, (new_trip_id, b["category"], b["title"], b["amount"], b["notes"]))
    
    conn.commit()
    conn.close()
    return {"message": "Trip copied successfully", "new_trip_id": new_trip_id}

# ----------------- 3. Stops Endpoints -----------------
@app.post("/api/trips/{trip_id}/stops")
def add_stop(trip_id: int, req: StopCreateRequest, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT user_id FROM trips WHERE id = ?", (trip_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Trip not found")
    if row["user_id"] != current_user["id"] and not current_user.get("is_admin"):
        conn.close()
        raise HTTPException(status_code=403, detail="Permission denied")
    
    # Determine order_index if not provided
    if req.order_index is None:
        cursor.execute("SELECT COALESCE(MAX(order_index), 0) + 1 as next_idx FROM stops WHERE trip_id = ?", (trip_id,))
        order_idx = cursor.fetchone()["next_idx"]
    else:
        order_idx = req.order_index

    cursor.execute("""
        INSERT INTO stops (trip_id, city_id, arrival_date, departure_date, order_index, transport_mode, transport_cost, accommodation_cost, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (trip_id, req.city_id, req.arrival_date, req.departure_date, order_idx, req.transport_mode, req.transport_cost, req.accommodation_cost, req.notes))
    stop_id = cursor.lastrowid
    conn.commit()
    
    cursor.execute("""
        SELECT s.*, c.name as city_name, c.country as city_country, c.region as city_region,
               c.lat as city_lat, c.lng as city_lng, c.image_url as city_image, c.cost_index
        FROM stops s
        JOIN cities c ON s.city_id = c.id
        WHERE s.id = ?
    """, (stop_id,))
    new_stop = dict(cursor.fetchone())
    new_stop["activities"] = []
    conn.close()
    return new_stop

@app.put("/api/stops/{stop_id}")
def update_stop(stop_id: int, req: StopUpdateRequest, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT s.*, t.user_id FROM stops s JOIN trips t ON s.trip_id = t.id WHERE s.id = ?", (stop_id,))
    stop = cursor.fetchone()
    if not stop:
        conn.close()
        raise HTTPException(status_code=404, detail="Stop not found")
    if stop["user_id"] != current_user["id"] and not current_user.get("is_admin"):
        conn.close()
        raise HTTPException(status_code=403, detail="Permission denied")
    
    fields = []
    vals = []
    if req.arrival_date is not None:
        fields.append("arrival_date = ?")
        vals.append(req.arrival_date)
    if req.departure_date is not None:
        fields.append("departure_date = ?")
        vals.append(req.departure_date)
    if req.transport_mode is not None:
        fields.append("transport_mode = ?")
        vals.append(req.transport_mode)
    if req.transport_cost is not None:
        fields.append("transport_cost = ?")
        vals.append(req.transport_cost)
    if req.accommodation_cost is not None:
        fields.append("accommodation_cost = ?")
        vals.append(req.accommodation_cost)
    if req.notes is not None:
        fields.append("notes = ?")
        vals.append(req.notes)
    
    if fields:
        vals.append(stop_id)
        cursor.execute(f"UPDATE stops SET {', '.join(fields)} WHERE id = ?", vals)
        conn.commit()
    
    cursor.execute("SELECT * FROM stops WHERE id = ?", (stop_id,))
    updated = dict(cursor.fetchone())
    conn.close()
    return updated

@app.delete("/api/stops/{stop_id}")
def delete_stop(stop_id: int, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT s.*, t.user_id FROM stops s JOIN trips t ON s.trip_id = t.id WHERE s.id = ?", (stop_id,))
    stop = cursor.fetchone()
    if not stop:
        conn.close()
        raise HTTPException(status_code=404, detail="Stop not found")
    if stop["user_id"] != current_user["id"] and not current_user.get("is_admin"):
        conn.close()
        raise HTTPException(status_code=403, detail="Permission denied")
    
    trip_id = stop["trip_id"]
    cursor.execute("DELETE FROM stops WHERE id = ?", (stop_id,))
    
    # Re-normalize order indexes
    cursor.execute("SELECT id FROM stops WHERE trip_id = ? ORDER BY order_index ASC", (trip_id,))
    remaining = cursor.fetchall()
    for idx, r in enumerate(remaining, 1):
        cursor.execute("UPDATE stops SET order_index = ? WHERE id = ?", (idx, r["id"]))
    
    conn.commit()
    conn.close()
    return {"message": "Stop deleted"}

@app.post("/api/trips/{trip_id}/stops/reorder")
def reorder_stops(trip_id: int, req: StopReorderRequest, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT user_id FROM trips WHERE id = ?", (trip_id,))
    row = cursor.fetchone()
    if not row or (row["user_id"] != current_user["id"] and not current_user.get("is_admin")):
        conn.close()
        raise HTTPException(status_code=403, detail="Permission denied")
    
    for idx, sid in enumerate(req.stop_ids, 1):
        cursor.execute("UPDATE stops SET order_index = ? WHERE id = ? AND trip_id = ?", (idx, sid, trip_id))
    
    conn.commit()
    conn.close()
    return {"message": "Stops reordered successfully"}

# ----------------- 4. Activities Endpoints -----------------
@app.post("/api/stops/{stop_id}/activities")
def add_activity_to_stop(stop_id: int, req: ActivityCreateRequest, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT s.*, t.user_id FROM stops s JOIN trips t ON s.trip_id = t.id WHERE s.id = ?", (stop_id,))
    stop = cursor.fetchone()
    if not stop:
        conn.close()
        raise HTTPException(status_code=404, detail="Stop not found")
    if stop["user_id"] != current_user["id"] and not current_user.get("is_admin"):
        conn.close()
        raise HTTPException(status_code=403, detail="Permission denied")
    
    city_id = req.city_id or stop["city_id"]
    cursor.execute("""
        INSERT INTO activities (stop_id, city_id, name, category, cost, duration_hours, day_number, time_slot, description, image_url, rating)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (stop_id, city_id, req.name, req.category, req.cost, req.duration_hours, req.day_number, req.time_slot, req.description, req.image_url, req.rating))
    act_id = cursor.lastrowid
    conn.commit()
    
    cursor.execute("SELECT * FROM activities WHERE id = ?", (act_id,))
    new_act = dict(cursor.fetchone())
    conn.close()
    return new_act

@app.put("/api/activities/{activity_id}")
def update_activity(activity_id: int, req: ActivityUpdateRequest, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT a.*, t.user_id 
        FROM activities a
        JOIN stops s ON a.stop_id = s.id
        JOIN trips t ON s.trip_id = t.id
        WHERE a.id = ?
    """, (activity_id,))
    act = cursor.fetchone()
    if not act:
        conn.close()
        raise HTTPException(status_code=404, detail="Activity not found")
    if act["user_id"] != current_user["id"] and not current_user.get("is_admin"):
        conn.close()
        raise HTTPException(status_code=403, detail="Permission denied")
    
    fields = []
    vals = []
    if req.name is not None:
        fields.append("name = ?")
        vals.append(req.name)
    if req.category is not None:
        fields.append("category = ?")
        vals.append(req.category)
    if req.cost is not None:
        fields.append("cost = ?")
        vals.append(req.cost)
    if req.duration_hours is not None:
        fields.append("duration_hours = ?")
        vals.append(req.duration_hours)
    if req.day_number is not None:
        fields.append("day_number = ?")
        vals.append(req.day_number)
    if req.time_slot is not None:
        fields.append("time_slot = ?")
        vals.append(req.time_slot)
    if req.description is not None:
        fields.append("description = ?")
        vals.append(req.description)
    if req.image_url is not None:
        fields.append("image_url = ?")
        vals.append(req.image_url)
    if req.stop_id is not None:
        fields.append("stop_id = ?")
        vals.append(req.stop_id)
    
    if fields:
        vals.append(activity_id)
        cursor.execute(f"UPDATE activities SET {', '.join(fields)} WHERE id = ?", vals)
        conn.commit()
    
    cursor.execute("SELECT * FROM activities WHERE id = ?", (activity_id,))
    updated = dict(cursor.fetchone())
    conn.close()
    return updated

@app.delete("/api/activities/{activity_id}")
def delete_activity(activity_id: int, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT a.*, t.user_id 
        FROM activities a
        JOIN stops s ON a.stop_id = s.id
        JOIN trips t ON s.trip_id = t.id
        WHERE a.id = ?
    """, (activity_id,))
    act = cursor.fetchone()
    if not act:
        conn.close()
        raise HTTPException(status_code=404, detail="Activity not found")
    if act["user_id"] != current_user["id"] and not current_user.get("is_admin"):
        conn.close()
        raise HTTPException(status_code=403, detail="Permission denied")
    
    cursor.execute("DELETE FROM activities WHERE id = ?", (activity_id,))
    conn.commit()
    conn.close()
    return {"message": "Activity deleted"}

# ----------------- 5. Cities & Search Endpoints -----------------
@app.get("/api/cities")
def search_cities(
    q: Optional[str] = "",
    region: Optional[str] = "all",
    cost_index: Optional[int] = None,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    conn = get_db()
    cursor = conn.cursor()
    
    query = "SELECT * FROM cities WHERE 1=1"
    params = []
    
    if q:
        query += " AND (name LIKE ? OR country LIKE ? OR description LIKE ?)"
        pattern = f"%{q}%"
        params.extend([pattern, pattern, pattern])
    
    if region and region.lower() != "all":
        query += " AND LOWER(region) = LOWER(?)"
        params.append(region)
        
    if cost_index:
        query += " AND cost_index = ?"
        params.append(cost_index)
        
    query += " ORDER BY popularity_score DESC, name ASC"
    cursor.execute(query, params)
    cities = [dict(c) for c in cursor.fetchall()]
    
    # Check if saved by current user
    if current_user:
        cursor.execute("SELECT city_id FROM saved_destinations WHERE user_id = ?", (current_user["id"],))
        saved_ids = {row["city_id"] for row in cursor.fetchall()}
        for c in cities:
            c["is_saved"] = c["id"] in saved_ids
    else:
        for c in cities:
            c["is_saved"] = False
            
    conn.close()
    return cities

@app.get("/api/cities/{city_id}")
def get_city_details(city_id: int):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM cities WHERE id = ?", (city_id,))
    city = cursor.fetchone()
    if not city:
        conn.close()
        raise HTTPException(status_code=404, detail="City not found")
    
    res = dict(city)
    cursor.execute("SELECT * FROM activities WHERE city_id = ? AND stop_id IS NULL ORDER BY rating DESC", (city_id,))
    res["catalog_activities"] = [dict(a) for a in cursor.fetchall()]
    conn.close()
    return res

@app.post("/api/cities/{city_id}/save")
def toggle_save_city(city_id: int, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM saved_destinations WHERE user_id = ? AND city_id = ?", (current_user["id"], city_id))
    exists = cursor.fetchone()
    
    if exists:
        cursor.execute("DELETE FROM saved_destinations WHERE id = ?", (exists["id"],))
        saved = False
    else:
        cursor.execute("INSERT INTO saved_destinations (user_id, city_id) VALUES (?, ?)", (current_user["id"], city_id))
        saved = True
        
    conn.commit()
    conn.close()
    return {"saved": saved}

@app.get("/api/user/saved-cities")
def get_saved_cities(current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT c.*, sd.created_at as saved_at
        FROM saved_destinations sd
        JOIN cities c ON sd.city_id = c.id
        WHERE sd.user_id = ?
        ORDER BY sd.created_at DESC
    """, (current_user["id"],))
    saved = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return saved

# ----------------- 6. Activities Catalog Search Endpoints -----------------
@app.get("/api/activities/catalog")
def search_catalog_activities(
    q: Optional[str] = "",
    city_id: Optional[int] = None,
    category: Optional[str] = "all",
    max_cost: Optional[float] = None,
    max_duration: Optional[float] = None
):
    conn = get_db()
    cursor = conn.cursor()
    
    query = """
        SELECT a.*, c.name as city_name, c.country as city_country
        FROM activities a
        JOIN cities c ON a.city_id = c.id
        WHERE a.stop_id IS NULL
    """
    params = []
    
    if q:
        query += " AND (a.name LIKE ? OR a.description LIKE ? OR c.name LIKE ?)"
        pattern = f"%{q}%"
        params.extend([pattern, pattern, pattern])
    
    if city_id:
        query += " AND a.city_id = ?"
        params.append(city_id)
        
    if category and category.lower() != "all":
        query += " AND LOWER(a.category) = LOWER(?)"
        params.append(category)
        
    if max_cost is not None:
        query += " AND a.cost <= ?"
        params.append(max_cost)
        
    if max_duration is not None:
        query += " AND a.duration_hours <= ?"
        params.append(max_duration)
        
    query += " ORDER BY a.rating DESC, a.name ASC"
    cursor.execute(query, params)
    acts = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return acts

# ----------------- 7. Trip Budget & Breakdown Endpoints -----------------
@app.get("/api/trips/{trip_id}/budget")
def get_trip_budget(trip_id: int, current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)):
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute("SELECT id, user_id, name, target_budget, is_public, start_date, end_date FROM trips WHERE id = ?", (trip_id,))
    trip = cursor.fetchone()
    if not trip:
        conn.close()
        raise HTTPException(status_code=404, detail="Trip not found")
        
    is_owner = current_user and current_user["id"] == trip["user_id"]
    is_admin = current_user and current_user.get("is_admin", 0) == 1
    if not trip["is_public"] and not (is_owner or is_admin):
        conn.close()
        raise HTTPException(status_code=403, detail="Trip is private")
    
    # 1. Transport & Stay from stops
    cursor.execute("SELECT COALESCE(SUM(transport_cost), 0) as transport, COALESCE(SUM(accommodation_cost), 0) as stay FROM stops WHERE trip_id = ?", (trip_id,))
    stops_cost = cursor.fetchone()
    transport_stops = float(stops_cost["transport"])
    stay_stops = float(stops_cost["stay"])
    
    # 2. Activities total
    cursor.execute("""
        SELECT COALESCE(SUM(a.cost), 0) as acts 
        FROM activities a 
        JOIN stops s ON a.stop_id = s.id 
        WHERE s.trip_id = ?
    """, (trip_id,))
    acts_total = float(cursor.fetchone()["acts"])
    
    # 3. Custom budget items
    cursor.execute("SELECT * FROM budget_items WHERE trip_id = ?", (trip_id,))
    budget_items = [dict(b) for b in cursor.fetchall()]
    
    custom_transport = sum(b["amount"] for b in budget_items if b["category"] == "transport")
    custom_stay = sum(b["amount"] for b in budget_items if b["category"] == "stay")
    custom_activities = sum(b["amount"] for b in budget_items if b["category"] == "activities")
    custom_meals = sum(b["amount"] for b in budget_items if b["category"] == "meals")
    custom_misc = sum(b["amount"] for b in budget_items if b["category"] == "misc")
    
    total_transport = transport_stops + custom_transport
    total_stay = stay_stops + custom_stay
    total_activities = acts_total + custom_activities
    total_meals = custom_meals
    total_misc = custom_misc
    
    grand_total = total_transport + total_stay + total_activities + total_meals + total_misc
    target_budget = float(trip["target_budget"] or 0.0)
    difference = target_budget - grand_total if target_budget > 0 else 0
    is_overbudget = target_budget > 0 and grand_total > target_budget
    
    # Day count calculation
    cursor.execute("""
        SELECT s.arrival_date, s.departure_date, c.name as city_name,
               s.transport_cost + s.accommodation_cost + 
               (SELECT COALESCE(SUM(a.cost), 0) FROM activities a WHERE a.stop_id = s.id) as stop_total
        FROM stops s
        JOIN cities c ON s.city_id = c.id
        WHERE s.trip_id = ?
        ORDER BY s.order_index ASC
    """, (trip_id,))
    stops_breakdown = [dict(r) for r in cursor.fetchall()]
    
    conn.close()
    
    return {
        "trip_id": trip_id,
        "trip_name": trip["name"],
        "target_budget": target_budget,
        "grand_total": grand_total,
        "difference": difference,
        "is_overbudget": is_overbudget,
        "categories": {
            "transport": total_transport,
            "stay": total_stay,
            "activities": total_activities,
            "meals": total_meals,
            "misc": total_misc
        },
        "budget_items": budget_items,
        "stops_breakdown": stops_breakdown
    }

@app.post("/api/trips/{trip_id}/budget-items")
def add_budget_item(trip_id: int, req: BudgetItemCreateRequest, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT user_id FROM trips WHERE id = ?", (trip_id,))
    trip = cursor.fetchone()
    if not trip or (trip["user_id"] != current_user["id"] and not current_user.get("is_admin")):
        conn.close()
        raise HTTPException(status_code=403, detail="Permission denied")
        
    cursor.execute("""
        INSERT INTO budget_items (trip_id, category, title, amount, notes)
        VALUES (?, ?, ?, ?, ?)
    """, (trip_id, req.category, req.title, req.amount, req.notes))
    item_id = cursor.lastrowid
    conn.commit()
    
    cursor.execute("SELECT * FROM budget_items WHERE id = ?", (item_id,))
    item = dict(cursor.fetchone())
    conn.close()
    return item

@app.delete("/api/budget-items/{item_id}")
def delete_budget_item(item_id: int, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT b.*, t.user_id 
        FROM budget_items b 
        JOIN trips t ON b.trip_id = t.id 
        WHERE b.id = ?
    """, (item_id,))
    row = cursor.fetchone()
    if not row or (row["user_id"] != current_user["id"] and not current_user.get("is_admin")):
        conn.close()
        raise HTTPException(status_code=403, detail="Permission denied")
        
    cursor.execute("DELETE FROM budget_items WHERE id = ?", (item_id,))
    conn.commit()
    conn.close()
    return {"message": "Budget item deleted"}

# ----------------- 8. Public / Community Showcase Endpoints -----------------
@app.get("/api/public/trips/{trip_id}")
def get_public_trip(trip_id: int):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT t.id, t.name, t.start_date, t.end_date, t.description, t.cover_photo, t.target_budget, t.created_at,
               u.name as creator_name, u.avatar_url as creator_avatar, u.travel_style as creator_style
        FROM trips t
        JOIN users u ON t.user_id = u.id
        WHERE t.id = ? AND t.is_public = 1
    """, (trip_id,))
    trip_row = cursor.fetchone()
    if not trip_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Public trip not found")
        
    trip = dict(trip_row)
    
    # Stops with activities
    cursor.execute("""
        SELECT s.*, c.name as city_name, c.country as city_country, c.region as city_region,
               c.lat as city_lat, c.lng as city_lng, c.image_url as city_image, c.cost_index
        FROM stops s
        JOIN cities c ON s.city_id = c.id
        WHERE s.trip_id = ?
        ORDER BY s.order_index ASC
    """, (trip_id,))
    stops = [dict(s) for s in cursor.fetchall()]
    
    for s in stops:
        cursor.execute("""
            SELECT name, category, cost, duration_hours, day_number, time_slot, description, image_url, rating
            FROM activities
            WHERE stop_id = ?
            ORDER BY day_number ASC
        """, (s["id"],))
        s["activities"] = [dict(a) for a in cursor.fetchall()]
        
    trip["stops"] = stops
    conn.close()
    return trip

@app.get("/api/public/explore")
def explore_public_trips():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT t.id, t.name, t.start_date, t.end_date, t.description, t.cover_photo, t.target_budget,
               u.name as creator_name, u.avatar_url as creator_avatar,
               (SELECT COUNT(*) FROM stops s WHERE s.trip_id = t.id) as stop_count,
               (SELECT COUNT(*) FROM activities a JOIN stops s ON a.stop_id = s.id WHERE s.trip_id = t.id) as activity_count
        FROM trips t
        JOIN users u ON t.user_id = u.id
        WHERE t.is_public = 1
        ORDER BY t.created_at DESC
        LIMIT 20
    """)
    trips = [dict(r) for r in cursor.fetchall()]
    
    for t in trips:
        cursor.execute("""
            SELECT c.name, c.country FROM stops s
            JOIN cities c ON s.city_id = c.id
            WHERE s.trip_id = ?
            ORDER BY s.order_index ASC
        """, (t["id"],))
        t["destinations"] = [f"{row['name']}, {row['country']}" for row in cursor.fetchall()]
        
    conn.close()
    return trips

# ----------------- 9. Admin & Analytics Endpoints -----------------
@app.get("/api/admin/stats")
def get_admin_stats(current_user: Dict[str, Any] = Depends(get_admin_user)):
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute("SELECT COUNT(*) as cnt FROM users")
    total_users = cursor.fetchone()["cnt"]
    
    cursor.execute("SELECT COUNT(*) as cnt FROM trips")
    total_trips = cursor.fetchone()["cnt"]
    
    cursor.execute("SELECT COUNT(*) as cnt FROM trips WHERE is_public = 1")
    public_trips = cursor.fetchone()["cnt"]
    
    cursor.execute("SELECT COUNT(*) as cnt FROM stops")
    total_stops = cursor.fetchone()["cnt"]
    
    cursor.execute("SELECT COUNT(*) as cnt FROM activities WHERE stop_id IS NOT NULL")
    planned_activities = cursor.fetchone()["cnt"]
    
    # Top destinations planned
    cursor.execute("""
        SELECT c.name, c.country, COUNT(s.id) as stop_count
        FROM stops s
        JOIN cities c ON s.city_id = c.id
        GROUP BY c.id
        ORDER BY stop_count DESC
        LIMIT 6
    """)
    top_cities = [dict(r) for r in cursor.fetchall()]
    
    # Popular activity categories
    cursor.execute("""
        SELECT category, COUNT(*) as count, AVG(cost) as avg_cost
        FROM activities
        GROUP BY category
        ORDER BY count DESC
    """)
    categories_breakdown = [dict(r) for r in cursor.fetchall()]
    
    # Average trip length & budget
    cursor.execute("SELECT AVG(target_budget) as avg_budget FROM trips WHERE target_budget > 0")
    avg_budget = cursor.fetchone()["avg_budget"] or 0
    
    conn.close()
    return {
        "total_users": total_users,
        "total_trips": total_trips,
        "public_trips": public_trips,
        "total_stops": total_stops,
        "planned_activities": planned_activities,
        "avg_target_budget": round(avg_budget, 2),
        "top_cities": top_cities,
        "categories_breakdown": categories_breakdown
    }

@app.get("/api/admin/trips")
def get_admin_trips(current_user: Dict[str, Any] = Depends(get_admin_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT t.id, t.name, t.start_date, t.end_date, t.target_budget, t.is_public, t.created_at,
               u.name as user_name, u.email as user_email,
               (SELECT COUNT(*) FROM stops s WHERE s.trip_id = t.id) as stop_count
        FROM trips t
        JOIN users u ON t.user_id = u.id
        ORDER BY t.created_at DESC
    """)
    trips = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return trips

@app.get("/api/admin/users")
def get_admin_users(current_user: Dict[str, Any] = Depends(get_admin_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT u.id, u.name, u.email, u.avatar_url, u.travel_style, u.is_admin, u.created_at,
               (SELECT COUNT(*) FROM trips t WHERE t.user_id = u.id) as trip_count
        FROM users u
        ORDER BY u.created_at DESC
    """)
    users = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return users

# ----------------- Serve Frontend Static Files -----------------
FRONTEND_DIR = Path(__file__).parent.parent / "frontend"

if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")

    @app.get("/{full_path:path}")
    def serve_frontend(full_path: str):
        file_path = FRONTEND_DIR / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(FRONTEND_DIR / "index.html")
