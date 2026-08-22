# GlobeTrotter 🌍 — Empowering Personalized Travel Planning

> **Product Requirements Document (PRD) v1.0 Implementation**
> A personalized, intelligent, and collaborative platform that transforms how individuals plan and experience multi-city travel.

---

## 🌟 Key Features & 13 Modules

1. **Authentication & Personas** (`/api/auth`): Full login, signup, session tokens, and 1-click demo personas (*The Planner*, *The Explorer*, *The Social Sharer*, *The Admin*).
2. **Dashboard & Central Hub**: Key performance indicators (Active Trips, Target Budget, Estimated Spend, Saved Destinations), Quick Plan CTA, recent itineraries, and recommended global destinations.
3. **Create Trip**: Name, start & end dates (with date range validation), description, curated cover photo picker or custom URL, target budget, and public/private visibility toggles.
4. **My Trips (Trip List)**: Filterable grid (All, Public/Shared), destination tag badges, budget progress bars, duration indicators, and quick action menus (View, Edit, Duplicate/Fork, Delete).
5. **Interactive Itinerary Builder**: Multi-stop ordering with city selector, arrival & departure date pickers, transit mode selection (Flight, Train, Car, Bus, Ferry), accommodation estimates, stop reordering (Move Up/Down), and activity assignment.
6. **Visual Route Mapping (Leaflet.js)**: Interactive map with custom numbered city pins, animated polyline route connecting all stops, and quick-view stop cards.
7. **Itinerary Day-Wise View**: Structured day-by-day travel plan with category badges, time slots (Morning, Afternoon, Evening, Night), and print/PDF-ready stylesheets.
8. **City Search & Discovery**: Real-time debounce search across 20+ world destinations, region filters (Europe, Asia, Americas, Africa, Oceania), cost index badges (Budget $, Moderate $$, Luxury $$$), popularity ratings, and bookmarking.
9. **Curated Activity Catalog**: Filter sightseeing, food & dining, adventure tours, cultural landmarks, nature hikes, and nightlife with duration, cost, and 1-click assignment to trip stops.
10. **Trip Budget & Cost Breakdown (Chart.js)**: Doughnut category breakdown (Transport, Accommodation, Activities, Meals, Misc), Stop spend bar chart, Over-budget warning banner / Savings buffer, average cost-per-day, and custom line item manager.
11. **Trip Calendar & Timeline Grid**: Day columns with time-slot allocations for activities.
12. **Public Sharing & "Copy Trip" Forking**: Unique public shareable URL (`/?share=<trip_id>`), read-only sanitized view, creator credit, and 1-click **"Copy Trip"** button that clones the entire multi-stop itinerary and budget into the user's account.
13. **Community Itineraries Showcase**: Public showcase of trips created by fellow travelers.
14. **User Profile & Settings**: Custom profile avatar, display name, bio, primary currency (USD $, EUR €, GBP £, INR ₹, JPY ¥), travel style, bookmarked destinations, and account deletion.
15. **Admin / Analytics Dashboard**: System metrics (Total users, Trips created, Public shares, Avg target budget), Top destination cities chart, Popular activity category distribution, and Registered user inspection.

---

## 🗄️ Relational Database Schema

- **`users`**: `id`, `name`, `email`, `password_hash`, `avatar_url`, `bio`, `currency`, `language`, `travel_style`, `is_admin`, `created_at`
- **`cities`**: `id`, `name`, `country`, `region`, `cost_index`, `popularity_score`, `lat`, `lng`, `image_url`, `description`, `avg_daily_cost`
- **`trips`**: `id`, `user_id` (FK to `users`), `name`, `start_date`, `end_date`, `description`, `cover_photo`, `target_budget`, `is_public`, `created_at`, `updated_at`
- **`stops`**: `id`, `trip_id` (FK cascade to `trips`), `city_id` (FK to `cities`), `arrival_date`, `departure_date`, `order_index`, `transport_mode`, `transport_cost`, `accommodation_cost`, `notes`
- **`activities`**: `id`, `stop_id` (FK cascade to `stops`), `city_id` (FK to `cities`), `name`, `category`, `cost`, `duration_hours`, `day_number`, `time_slot`, `description`, `image_url`, `rating`
- **`budget_items`**: `id`, `trip_id` (FK cascade to `trips`), `category`, `title`, `amount`, `notes`
- **`saved_destinations`**: `id`, `user_id` (FK cascade to `users`), `city_id` (FK cascade to `cities`), `created_at`

---

## 🚀 Quickstart & Running the Application

### 1. Launch Server
```powershell
.\.venv\Scripts\python.exe run.py
```
Open your browser at: **`http://127.0.0.1:8000`**

### 2. Run Automated Tests
```powershell
.\.venv\Scripts\python.exe tests/test_backend.py
```

### 3. Demo Persona Credentials
| Persona | Email | Password | Role |
| :--- | :--- | :--- | :--- |
| **The Planner** | `planner@globetrotter.io` | `planner123` | Multi-city itinerary planner |
| **The Explorer** | `explorer@globetrotter.io` | `explorer123` | Backpacker & destination explorer |
| **The Social Sharer** | `sharer@globetrotter.io` | `sharer123` | Visual photographer & publisher |
| **The Admin** | `admin@globetrotter.io` | `admin123` | Platform curator & analytics |
