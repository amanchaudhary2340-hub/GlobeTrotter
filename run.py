#!/usr/bin/env python3
"""
GlobeTrotter — Full-Stack Launcher
Starts the Uvicorn ASGI server and serves the GlobeTrotter application.
"""

import sys
import os
from pathlib import Path

# Add backend directory to Python path
ROOT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = ROOT_DIR / "backend"
sys.path.insert(0, str(BACKEND_DIR))

import uvicorn
from database import init_db
from seed_data import seed_database

def main():
    print("=" * 60)
    print(" GlobeTrotter — Multi-City Travel Planning Application")
    print("=" * 60)
    
    print("\n[1/3] Initializing SQLite Relational Database & Foreign Keys...")
    init_db()
    
    print("[2/3] Seeding Initial Curated Cities, Activities, and Sample Personas...")
    seed_database()
    
    print("[3/3] Starting GlobeTrotter Web Server on http://127.0.0.1:8000 ...")
    print("\nPress Ctrl+C to stop the server.\n")
    
    uvicorn.run(
        "main:app",
        app_dir=str(BACKEND_DIR),
        host="127.0.0.1",
        port=8000,
        reload=False,
        log_level="info"
    )

if __name__ == "__main__":
    main()
