import sqlite3
from database import get_db, init_db
from auth import hash_password

CITIES_DATA = [
    {
        "name": "Paris",
        "country": "France",
        "region": "Europe",
        "cost_index": 3,
        "popularity_score": 4.9,
        "lat": 48.8566,
        "lng": 2.3522,
        "image_url": "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=80",
        "description": "The City of Light captivates with timeless architecture, haute cuisine, world-class art collections, and romantic riverside strolls.",
        "avg_daily_cost": 210.0
    },
    {
        "name": "Rome",
        "country": "Italy",
        "region": "Europe",
        "cost_index": 2,
        "popularity_score": 4.8,
        "lat": 41.9028,
        "lng": 12.4964,
        "image_url": "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1200&q=80",
        "description": "An open-air museum filled with ancient ruins, Renaissance piazzas, lively trattorias, and breathtaking Vatican treasures.",
        "avg_daily_cost": 165.0
    },
    {
        "name": "Barcelona",
        "country": "Spain",
        "region": "Europe",
        "cost_index": 2,
        "popularity_score": 4.8,
        "lat": 41.3851,
        "lng": 2.1734,
        "image_url": "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?auto=format&fit=crop&w=1200&q=80",
        "description": "A vibrant Mediterranean coastal city celebrated for Gaudí masterpieces, Gothic quarters, world-class tapas, and sunny beaches.",
        "avg_daily_cost": 150.0
    },
    {
        "name": "Tokyo",
        "country": "Japan",
        "region": "Asia",
        "cost_index": 3,
        "popularity_score": 4.95,
        "lat": 35.6762,
        "lng": 139.6503,
        "image_url": "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1200&q=80",
        "description": "A mesmerizing fusion of ultramodern neon skyscrapers, ancient Shinto shrines, culinary perfection, and vibrant subcultures.",
        "avg_daily_cost": 190.0
    },
    {
        "name": "Kyoto",
        "country": "Japan",
        "region": "Asia",
        "cost_index": 2,
        "popularity_score": 4.9,
        "lat": 35.0116,
        "lng": 135.7681,
        "image_url": "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80",
        "description": "The historical heart of Japan with thousands of classical Buddhist temples, serene bamboo groves, traditional teahouses, and geisha districts.",
        "avg_daily_cost": 140.0
    },
    {
        "name": "New York City",
        "country": "United States",
        "region": "Americas",
        "cost_index": 3,
        "popularity_score": 4.9,
        "lat": 40.7128,
        "lng": -74.0060,
        "image_url": "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=1200&q=80",
        "description": "The iconic global metropolis with world-famous skyline, Broadway theater, diverse neighborhoods, and endless energy.",
        "avg_daily_cost": 280.0
    },
    {
        "name": "Bali",
        "country": "Indonesia",
        "region": "Asia",
        "cost_index": 1,
        "popularity_score": 4.85,
        "lat": -8.4095,
        "lng": 115.1889,
        "image_url": "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80",
        "description": "An island paradise known for lush volcanic hills, emerald rice terraces, spiritual water temples, surf breaks, and wellness sanctuaries.",
        "avg_daily_cost": 65.0
    },
    {
        "name": "Cape Town",
        "country": "South Africa",
        "region": "Africa",
        "cost_index": 1,
        "popularity_score": 4.75,
        "lat": -33.9249,
        "lng": 18.4241,
        "image_url": "https://images.unsplash.com/photo-1580618672591-eb180b1a973f?auto=format&fit=crop&w=1200&q=80",
        "description": "Where dramatic Table Mountain meets two oceans, offering world-class vineyards, coastal drives, and rich multicultural heritage.",
        "avg_daily_cost": 85.0
    },
    {
        "name": "Sydney",
        "country": "Australia",
        "region": "Oceania",
        "cost_index": 3,
        "popularity_score": 4.8,
        "lat": -33.8688,
        "lng": 151.2093,
        "image_url": "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?auto=format&fit=crop&w=1200&q=80",
        "description": "Harbor beauty defined by the Opera House and Harbour Bridge, golden surf beaches, coastal walks, and sun-soaked dining.",
        "avg_daily_cost": 220.0
    },
    {
        "name": "London",
        "country": "United Kingdom",
        "region": "Europe",
        "cost_index": 3,
        "popularity_score": 4.9,
        "lat": 51.5074,
        "lng": -0.1278,
        "image_url": "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1200&q=80",
        "description": "Dynamic history, majestic royal parks, world-renowned museums, West End theatre, and rich cosmopolitan neighborhoods.",
        "avg_daily_cost": 240.0
    },
    {
        "name": "Cairo",
        "country": "Egypt",
        "region": "Africa",
        "cost_index": 1,
        "popularity_score": 4.7,
        "lat": 30.0444,
        "lng": 31.2357,
        "image_url": "https://images.unsplash.com/photo-1572252009286-268acec5ca0a?auto=format&fit=crop&w=1200&q=80",
        "description": "Gateway to the Great Pyramids of Giza, the timeless Nile River, ancient bazaar alleyways, and millennia of pharaonic wonders.",
        "avg_daily_cost": 60.0
    },
    {
        "name": "Bangkok",
        "country": "Thailand",
        "region": "Asia",
        "cost_index": 1,
        "popularity_score": 4.8,
        "lat": 13.7563,
        "lng": 100.5018,
        "image_url": "https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=1200&q=80",
        "description": "A sensory explosion of ornate golden shrines, bustling canal life, legendary street food night markets, and rooftop lounges.",
        "avg_daily_cost": 70.0
    },
    {
        "name": "Rio de Janeiro",
        "country": "Brazil",
        "region": "Americas",
        "cost_index": 2,
        "popularity_score": 4.7,
        "lat": -22.9068,
        "lng": -43.1729,
        "image_url": "https://images.unsplash.com/photo-1483729558449-99ef09a8c325?auto=format&fit=crop&w=1200&q=80",
        "description": "Famous for Christ the Redeemer overlooking Sugarloaf Mountain, Copacabana sands, samba rhythms, and breathtaking coastal peaks.",
        "avg_daily_cost": 110.0
    },
    {
        "name": "Amsterdam",
        "country": "Netherlands",
        "region": "Europe",
        "cost_index": 2,
        "popularity_score": 4.8,
        "lat": 52.3676,
        "lng": 4.9041,
        "image_url": "https://images.unsplash.com/photo-1512470876302-972faa2aa9a4?auto=format&fit=crop&w=1200&q=80",
        "description": "Charming canal rings, historic gabled townhouses, van Gogh treasures, vibrant cycling culture, and open flower markets.",
        "avg_daily_cost": 180.0
    },
    {
        "name": "Dubai",
        "country": "United Arab Emirates",
        "region": "Asia",
        "cost_index": 3,
        "popularity_score": 4.8,
        "lat": 25.2048,
        "lng": 55.2708,
        "image_url": "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=80",
        "description": "Futuristic skyline with Burj Khalifa, desert dune safaris, luxury shopping, man-made archipelago islands, and fine dining.",
        "avg_daily_cost": 260.0
    },
    {
        "name": "Prague",
        "country": "Czech Republic",
        "region": "Europe",
        "cost_index": 1,
        "popularity_score": 4.8,
        "lat": 50.0755,
        "lng": 14.4378,
        "image_url": "https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?auto=format&fit=crop&w=1200&q=80",
        "description": "The City of a Hundred Spires featuring fairytale Charles Bridge, historic Old Town Square, castle courtyards, and craft beer halls.",
        "avg_daily_cost": 95.0
    },
    {
        "name": "Reykjavik",
        "country": "Iceland",
        "region": "Europe",
        "cost_index": 3,
        "popularity_score": 4.75,
        "lat": 64.1466,
        "lng": -21.9426,
        "image_url": "https://images.unsplash.com/photo-1504893524553-b855bce32c67?auto=format&fit=crop&w=1200&q=80",
        "description": "Gateway to the Northern Lights, geothermal lagoons, black sand beaches, roaring waterfalls, and glacial adventures.",
        "avg_daily_cost": 250.0
    },
    {
        "name": "Vancouver",
        "country": "Canada",
        "region": "Americas",
        "cost_index": 2,
        "popularity_score": 4.7,
        "lat": 49.2827,
        "lng": -123.1207,
        "image_url": "https://images.unsplash.com/photo-1559511260-66a65e0982d5?auto=format&fit=crop&w=1200&q=80",
        "description": "Where coastal rainforest mountains meet the Pacific ocean, ideal for seawall cycling, culinary seafood, and mountain hikes.",
        "avg_daily_cost": 175.0
    },
    {
        "name": "Singapore",
        "country": "Singapore",
        "region": "Asia",
        "cost_index": 3,
        "popularity_score": 4.85,
        "lat": 1.3521,
        "lng": 103.8198,
        "image_url": "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=1200&q=80",
        "description": "A garden city of supertrees, futuristic biodomes, Michelin-rated hawker stalls, and sparkling Marina Bay architecture.",
        "avg_daily_cost": 210.0
    },
    {
        "name": "Cusco",
        "country": "Peru",
        "region": "Americas",
        "cost_index": 1,
        "popularity_score": 4.9,
        "lat": -13.5319,
        "lng": -71.9675,
        "image_url": "https://images.unsplash.com/photo-1526392060635-9d6019884377?auto=format&fit=crop&w=1200&q=80",
        "description": "Ancient capital of the Inca Empire in the Sacred Valley, springboard for breathtaking treks to Machu Picchu.",
        "avg_daily_cost": 75.0
    }
]

ACTIVITIES_BY_CITY = {
    "Paris": [
        {"name": "Eiffel Tower Summit Access & Champagne", "category": "Sightseeing", "cost": 45.0, "duration": 2.5, "time_slot": "Evening", "desc": "Ascend to the highest accessible observation platform for sweeping 360-degree twilight views of Paris.", "img": "https://images.unsplash.com/photo-1543349689-9a4d426bee8e?auto=format&fit=crop&w=800&q=80"},
        {"name": "Louvre Museum Masterpieces Guided Tour", "category": "Culture & History", "cost": 65.0, "duration": 3.0, "time_slot": "Morning", "desc": "Skip-the-line guided discovery of Mona Lisa, Venus de Milo, and the Winged Victory of Samothrace.", "img": "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=800&q=80"},
        {"name": "Montmartre Artisanal Bakery & Food Tasting", "category": "Food & Dining", "cost": 75.0, "duration": 3.0, "time_slot": "Afternoon", "desc": "Stroll cobblestone village lanes sampling fresh croissants, macarons, aged cheeses, and French wines.", "img": "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80"},
        {"name": "Seine River Sunset Glass-Canopy Cruise", "category": "Sightseeing", "cost": 25.0, "duration": 1.5, "time_slot": "Evening", "desc": "Glide under historic stone bridges as illuminated monuments glow in the Parisian evening light.", "img": "https://images.unsplash.com/photo-1478358161113-b0e11994a36b?auto=format&fit=crop&w=800&q=80"},
        {"name": "Latin Quarter Evening Jazz Club & Cocktails", "category": "Nightlife", "cost": 40.0, "duration": 2.5, "time_slot": "Night", "desc": "Intimate subterranean jazz club with legendary acoustic live performances and signature cocktails.", "img": "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=800&q=80"}
    ],
    "Rome": [
        {"name": "Colosseum Arena Floor & Ancient Forum Walking Tour", "category": "Culture & History", "cost": 60.0, "duration": 3.5, "time_slot": "Morning", "desc": "Exclusive gladiators gate arena entrance followed by Roman Forum and Palatine Hill exploration.", "img": "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=800&q=80"},
        {"name": "Vatican Museums & Sistine Chapel Early Entry", "category": "Culture & History", "cost": 70.0, "duration": 3.0, "time_slot": "Morning", "desc": "Marvel at Michelangelo's ceiling frescoes before the main crowds arrive in St. Peter's Basilica.", "img": "https://images.unsplash.com/photo-1531572753322-ad063cecc140?auto=format&fit=crop&w=800&q=80"},
        {"name": "Trastevere Twilight Street Food & Wine Crawl", "category": "Food & Dining", "cost": 65.0, "duration": 3.0, "time_slot": "Evening", "desc": "Taste handmade suppli, crispy Roman pizza, fresh cacio e pepe pasta, and artisanal gelato.", "img": "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80"},
        {"name": "Appian Way Electric Bike Sunset Ride", "category": "Adventure", "cost": 45.0, "duration": 2.5, "time_slot": "Afternoon", "desc": "Cycle along the ancient basalt stones and Roman aqueducts through the lush regional park.", "img": "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=800&q=80"}
    ],
    "Barcelona": [
        {"name": "Sagrada Família Fast-Track Tower Climb", "category": "Sightseeing", "cost": 40.0, "duration": 2.0, "time_slot": "Morning", "desc": "Marvel at the stained glass kaleidoscope inside Gaudí's unfinished cathedral and panoramic spire views.", "img": "https://images.unsplash.com/photo-1583779457094-0cef1bad0523?auto=format&fit=crop&w=800&q=80"},
        {"name": "Park Güell Whimsical Mosaic Discovery", "category": "Culture & History", "cost": 20.0, "duration": 2.0, "time_slot": "Afternoon", "desc": "Explore Gaudí's fantastical hilltop wonderland with serpentine benches overlooking the Mediterranean.", "img": "https://images.unsplash.com/photo-1564221710304-0b37c8b9d729?auto=format&fit=crop&w=800&q=80"},
        {"name": "El Born Tapas, Jamón & Sangria Workshop", "category": "Food & Dining", "cost": 55.0, "duration": 2.5, "time_slot": "Evening", "desc": "Learn how to prepare authentic Catalan tapas and mix fruity sangria with a local chef.", "img": "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80"},
        {"name": "Barceloneta Beach Paddleboarding & Sunset Drink", "category": "Adventure", "cost": 35.0, "duration": 2.0, "time_slot": "Evening", "desc": "Stand-up paddle session on calm turquoise waters followed by chilled cava at a beachside chiringuito.", "img": "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80"}
    ],
    "Tokyo": [
        {"name": "Shibuya Crossing & Harajuku Hidden Alleyways Tour", "category": "Sightseeing", "cost": 35.0, "duration": 3.0, "time_slot": "Afternoon", "desc": "Experience the world's busiest pedestrian intersection and discover hidden vintage boutiques.", "img": "https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=800&q=80"},
        {"name": "Tsukiji Outer Market Fresh Sushi & Wagyu Tasting", "category": "Food & Dining", "cost": 70.0, "duration": 2.5, "time_slot": "Morning", "desc": "Savor melt-in-mouth otoro sashimi, tamagoyaki omelet, and flame-torched A5 wagyu skewers.", "img": "https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=800&q=80"},
        {"name": "teamLab Planets Immersive Digital Art Museum", "category": "Culture & History", "cost": 38.0, "duration": 2.0, "time_slot": "Morning", "desc": "Wade through water and walk through infinite crystal worlds in this world-renowned interactive exhibit.", "img": "https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=800&q=80"},
        {"name": "Shinjuku Golden Gai Micro-Bar Hopping", "category": "Nightlife", "cost": 50.0, "duration": 3.0, "time_slot": "Night", "desc": "Explore 6 narrow lantern-lit alleys packed with over 200 quirky 6-seat themed bars.", "img": "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80"}
    ],
    "Kyoto": [
        {"name": "Fushimi Inari 10,000 Torii Gates Sunrise Hike", "category": "Nature", "cost": 0.0, "duration": 2.5, "time_slot": "Morning", "desc": "Peaceful early morning ascent through vibrant vermilion shrine tunnels winding up sacred Mount Inari.", "img": "https://images.unsplash.com/photo-1478436127897-769e1b3f0f36?auto=format&fit=crop&w=800&q=80"},
        {"name": "Arashiyama Bamboo Grove & Tenryu-ji Zen Gardens", "category": "Nature", "cost": 15.0, "duration": 2.5, "time_slot": "Morning", "desc": "Walk among towering stalks of green bamboo and contemplate serene 14th-century pond gardens.", "img": "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80"},
        {"name": "Traditional Matcha Tea Ceremony in Historic Machiya", "category": "Culture & History", "cost": 45.0, "duration": 1.5, "time_slot": "Afternoon", "desc": "Learn ancient meditative tea rituals from a licensed master wearing a tailored silk kimono.", "img": "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=800&q=80"}
    ],
    "New York City": [
        {"name": "Summit One Vanderbilt Observation Experience", "category": "Sightseeing", "cost": 52.0, "duration": 2.0, "time_slot": "Morning", "desc": "Step into multi-sensory reflective glass infinity rooms suspended 1,100 feet above Midtown Manhattan.", "img": "https://images.unsplash.com/photo-1534430480872-3498386e7856?auto=format&fit=crop&w=800&q=80"},
        {"name": "Broadway Musical Premium Orchestra Seating", "category": "Culture & History", "cost": 140.0, "duration": 3.0, "time_slot": "Evening", "desc": "Immerse yourself in world-class musical theatre under the dazzling marquees of Times Square.", "img": "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=800&q=80"},
        {"name": "Central Park Bike Rental & Hidden Bridges Ride", "category": "Nature", "cost": 25.0, "duration": 2.5, "time_slot": "Afternoon", "desc": "Pedal around Bow Bridge, Bethesda Terrace, Strawberry Fields, and the reservoir skyline loop.", "img": "https://images.unsplash.com/photo-1568515387631-8b650bbcdb90?auto=format&fit=crop&w=800&q=80"}
    ],
    "Bali": [
        {"name": "Ubud Sacred Monkey Forest & Rice Terrace Swing", "category": "Adventure", "cost": 30.0, "duration": 4.0, "time_slot": "Morning", "desc": "Swing over emerald valleys of Tegallalang rice paddies and meet playful macaques in ancient temple forest.", "img": "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80"},
        {"name": "Mount Batur Sunrise Trek with Volcano Breakfast", "category": "Adventure", "cost": 45.0, "duration": 5.0, "time_slot": "Morning", "desc": "Hike under starry skies to catch a glowing caldera sunrise while enjoying eggs cooked in natural steam vents.", "img": "https://images.unsplash.com/photo-1518548419970-58e3b4079ab2?auto=format&fit=crop&w=800&q=80"},
        {"name": "Uluwatu Sunset Clifftop Temple & Kecak Fire Dance", "category": "Culture & History", "cost": 25.0, "duration": 3.0, "time_slot": "Evening", "desc": "Mesmerizing choral fire performance set against dramatic ocean cliffs as the sun dips below the Indian Ocean.", "img": "https://images.unsplash.com/photo-1544644181-1484b3fdfc62?auto=format&fit=crop&w=800&q=80"}
    ],
    "Cape Town": [
        {"name": "Table Mountain Aerial Cableway & Summit Trek", "category": "Nature", "cost": 30.0, "duration": 3.0, "time_slot": "Morning", "desc": "Revolving 360-degree cable car ride to the flat summit plateau offering ocean vistas.", "img": "https://images.unsplash.com/photo-1580618672591-eb180b1a973f?auto=format&fit=crop&w=800&q=80"},
        {"name": "Boulders Beach African Penguin Colony Visit", "category": "Nature", "cost": 20.0, "duration": 2.0, "time_slot": "Afternoon", "desc": "Boardwalk stroll feet away from hundreds of wild nesting African penguins on white granite sands.", "img": "https://images.unsplash.com/photo-1576487248805-acf45f51604a?auto=format&fit=crop&w=800&q=80"},
        {"name": "Stellenbosch Vineyard Wine & Cheese Tasting", "category": "Food & Dining", "cost": 50.0, "duration": 4.0, "time_slot": "Afternoon", "desc": "Sample award-winning Pinotage and Chenin Blanc nestled among Cape Dutch historical estates.", "img": "https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=800&q=80"}
    ]
}

def seed_database():
    init_db()
    conn = get_db()
    cursor = conn.cursor()

    # Check if already seeded
    cursor.execute("SELECT COUNT(*) as cnt FROM users")
    if cursor.fetchone()["cnt"] > 0:
        conn.close()
        return

    print("Seeding database with default personas, cities, activities, and sample trips...")

    # 1. Insert Users
    users_to_seed = [
        ("Sarah Jenkins", "planner@globetrotter.io", "planner123", "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80", "Multi-city logistics enthusiast and architectural explorer.", "USD", "English", "Balanced", 0),
        ("Alex Rivera", "explorer@globetrotter.io", "explorer123", "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80", "Backpacking across continents on budget gems and street eats.", "EUR", "English", "Backpacker", 0),
        ("Maya Lin", "sharer@globetrotter.io", "sharer123", "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80", "Travel photographer sharing visual narratives and boutique escapes.", "USD", "English", "Luxury", 0),
        ("GlobeTrotter Admin", "admin@globetrotter.io", "admin123", "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80", "Platform curator and systems administrator.", "USD", "English", "Balanced", 1),
    ]

    user_ids = {}
    for name, email, pwd, avatar, bio, curr, lang, style, admin in users_to_seed:
        pwd_hash = hash_password(pwd)
        cursor.execute("""
            INSERT INTO users (name, email, password_hash, avatar_url, bio, currency, language, travel_style, is_admin)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (name, email, pwd_hash, avatar, bio, curr, lang, style, admin))
        user_ids[email] = cursor.lastrowid

    # 2. Insert Cities
    city_ids = {}
    for c in CITIES_DATA:
        cursor.execute("""
            INSERT INTO cities (name, country, region, cost_index, popularity_score, lat, lng, image_url, description, avg_daily_cost)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (c["name"], c["country"], c["region"], c["cost_index"], c["popularity_score"], c["lat"], c["lng"], c["image_url"], c["description"], c["avg_daily_cost"]))
        city_ids[c["name"]] = cursor.lastrowid

    # 3. Insert Master Catalog Activities
    for city_name, acts in ACTIVITIES_BY_CITY.items():
        cid = city_ids.get(city_name)
        if not cid:
            continue
        for a in acts:
            cursor.execute("""
                INSERT INTO activities (stop_id, city_id, name, category, cost, duration_hours, day_number, time_slot, description, image_url, rating)
                VALUES (NULL, ?, ?, ?, ?, ?, 1, ?, ?, ?, 4.9)
            """, (cid, a["name"], a["category"], a["cost"], a["duration"], a["time_slot"], a["desc"], a["img"]))

    # 4. Insert Sample Trips for Sarah Jenkins (The Planner)
    sarah_id = user_ids["planner@globetrotter.io"]
    
    # Sample Trip 1: European Grand Tour (Paris -> Rome -> Barcelona)
    cursor.execute("""
        INSERT INTO trips (user_id, name, start_date, end_date, description, cover_photo, target_budget, is_public)
        VALUES (?, ?, '2026-09-10', '2026-09-22', ?, ?, 3500.0, 1)
    """, (
        sarah_id,
        "Classic European Odyssey: Paris, Rome & Barcelona",
        "A 12-day journey spanning world-class art in Paris, Roman antiquity, and sunny tapas streets in Catalonia.",
        "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=1200&q=80"
    ))
    trip1_id = cursor.lastrowid

    # Add Stops for Trip 1
    stops_info = [
        (trip1_id, city_ids["Paris"], "2026-09-10", "2026-09-14", 1, "Flight", 180.0, 480.0, "Stay near Le Marais for easy cafe access"),
        (trip1_id, city_ids["Rome"], "2026-09-14", "2026-09-18", 2, "Flight", 95.0, 380.0, "Apartment near Piazza Navona"),
        (trip1_id, city_ids["Barcelona"], "2026-09-18", "2026-09-22", 3, "Flight", 85.0, 420.0, "Boutique hotel in Gothic Quarter")
    ]
    stop_ids = []
    for s in stops_info:
        cursor.execute("""
            INSERT INTO stops (trip_id, city_id, arrival_date, departure_date, order_index, transport_mode, transport_cost, accommodation_cost, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, s)
        stop_ids.append(cursor.lastrowid)

    # Assign activities to Trip 1 stops
    # Paris stop activities
    paris_stop = stop_ids[0]
    p_acts = [
        (paris_stop, city_ids["Paris"], "Eiffel Tower Summit Access & Champagne", "Sightseeing", 45.0, 2.5, 1, "Evening", "Sunset champagne toast on top floor.", "https://images.unsplash.com/photo-1543349689-9a4d426bee8e?auto=format&fit=crop&w=800&q=80"),
        (paris_stop, city_ids["Paris"], "Louvre Museum Masterpieces Guided Tour", "Culture & History", 65.0, 3.0, 2, "Morning", "Guided tour of Renaissance treasures.", "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=800&q=80"),
        (paris_stop, city_ids["Paris"], "Montmartre Artisanal Bakery & Food Tasting", "Food & Dining", 75.0, 3.0, 3, "Afternoon", "Pastry and wine crawl in Montmartre.", "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80")
    ]
    for act in p_acts:
        cursor.execute("""
            INSERT INTO activities (stop_id, city_id, name, category, cost, duration_hours, day_number, time_slot, description, image_url, rating)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 4.9)
        """, act)

    # Rome stop activities
    rome_stop = stop_ids[1]
    r_acts = [
        (rome_stop, city_ids["Rome"], "Colosseum Arena Floor & Ancient Forum", "Culture & History", 60.0, 3.5, 1, "Morning", "VIP gladiators gate entrance.", "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=800&q=80"),
        (rome_stop, city_ids["Rome"], "Trastevere Twilight Street Food & Wine Crawl", "Food & Dining", 65.0, 3.0, 2, "Evening", "Authentic pasta and gelato tasting.", "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80")
    ]
    for act in r_acts:
        cursor.execute("""
            INSERT INTO activities (stop_id, city_id, name, category, cost, duration_hours, day_number, time_slot, description, image_url, rating)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 4.8)
        """, act)

    # Barcelona stop activities
    bcn_stop = stop_ids[2]
    b_acts = [
        (bcn_stop, city_ids["Barcelona"], "Sagrada Família Fast-Track Tower Climb", "Sightseeing", 40.0, 2.0, 1, "Morning", "Gaudi's masterpiece and tower view.", "https://images.unsplash.com/photo-1583779457094-0cef1bad0523?auto=format&fit=crop&w=800&q=80"),
        (bcn_stop, city_ids["Barcelona"], "El Born Tapas, Jamón & Sangria Workshop", "Food & Dining", 55.0, 2.5, 2, "Evening", "Hands-on tapas cooking and pairing.", "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80")
    ]
    for act in b_acts:
        cursor.execute("""
            INSERT INTO activities (stop_id, city_id, name, category, cost, duration_hours, day_number, time_slot, description, image_url, rating)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 4.9)
        """, act)

    # Budget items for Trip 1
    budget_items = [
        (trip1_id, "transport", "International Flights (NYC - CDG / BCN - NYC)", 920.0, "Roundtrip transatlantic flights"),
        (trip1_id, "stay", "Accommodations (12 nights total)", 1280.0, "Hotels & central apartments"),
        (trip1_id, "activities", "Museum & Tour Passes", 340.0, "Pre-booked activity admissions"),
        (trip1_id, "meals", "Dining & Groceries Estimate", 600.0, "Approx $50/day food budget"),
        (trip1_id, "misc", "Travel Insurance & Sim Card", 110.0, "Coverage & connectivity")
    ]
    for bi in budget_items:
        cursor.execute("""
            INSERT INTO budget_items (trip_id, category, title, amount, notes)
            VALUES (?, ?, ?, ?, ?)
        """, bi)

    # Sample Trip 2: Japan Cultural Explorer (Tokyo -> Kyoto)
    cursor.execute("""
        INSERT INTO trips (user_id, name, start_date, end_date, description, cover_photo, target_budget, is_public)
        VALUES (?, ?, '2026-10-05', '2026-10-15', ?, ?, 3200.0, 1)
    """, (
        sarah_id,
        "Autumn in Japan: Tokyo High-Tech & Kyoto Zen",
        "Neon nights, Shinkansen bullet trains, fall foliage, and ancient shrines.",
        "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1200&q=80"
    ))
    trip2_id = cursor.lastrowid
    
    cursor.execute("""
        INSERT INTO stops (trip_id, city_id, arrival_date, departure_date, order_index, transport_mode, transport_cost, accommodation_cost, notes)
        VALUES (?, ?, '2026-10-05', '2026-10-10', 1, 'Flight', 200.0, 600.0, 'Shinjuku base'),
               (?, ?, '2026-10-10', '2026-10-15', 2, 'Train', 110.0, 500.0, 'Ryokan near Gion')
    """, (trip2_id, city_ids["Tokyo"], trip2_id, city_ids["Kyoto"]))

    # Saved destinations for Sarah
    cursor.execute("""
        INSERT INTO saved_destinations (user_id, city_id)
        VALUES (?, ?), (?, ?), (?, ?)
    """, (sarah_id, city_ids["Tokyo"], sarah_id, city_ids["Reykjavik"], sarah_id, city_ids["Cape Town"]))

    conn.commit()
    conn.close()
    print("Database seeding completed successfully.")

if __name__ == "__main__":
    seed_database()
