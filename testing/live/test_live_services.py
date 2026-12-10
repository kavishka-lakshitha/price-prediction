"""OPTIONAL LIVE TESTS (LIVE_001 … LIVE_005) — call the REAL running services, read-only.
Skipped unless RUN_LIVE_TESTS=1. Start the app first (start-backend.bat), then:
    set RUN_LIVE_TESTS=1            (Windows)      export RUN_LIVE_TESTS=1   (Linux/Mac)
    pytest live -v
Nothing is written: only GET requests. These are not part of the Excel file.
"""
import json
import os
import urllib.request

import pytest

FARMER = os.environ.get("FARMER_URL", "http://localhost:5002")
BUYER = os.environ.get("BUYER_URL", "http://localhost:5003")
ML = os.environ.get("ML_URL", "http://localhost:8001")
pytestmark = pytest.mark.live


def get(url):
    with urllib.request.urlopen(url, timeout=30) as r:
        return r.status, json.loads(r.read().decode("utf-8"))


def test_LIVE_001_farmer_service_health():
    assert get(f"{FARMER}/health") == (200, {"status": "ok"})


def test_LIVE_002_buyer_service_health():
    status, body = get(f"{BUYER}/health")
    assert status == 200 and body["service"] == "buyer-service"


def test_LIVE_003_ml_service_status():
    status, body = get(f"{ML}/")
    assert status == 200 and body["status"] == "ok"


def test_LIVE_004_prediction_through_real_services():
    status, body = get(f"{FARMER}/api/predictions?vegetable=Carrot&district=Kurunegala")
    assert status == 200 and body["data"]["vegetable"] == "Carrot" and len(body["data"]["forecasts"]) == 3


def test_LIVE_005_listings_from_real_database():
    status, body = get(f"{BUYER}/listings/vegetables?limit=5")
    assert status == 200 and isinstance(body["data"], list)
