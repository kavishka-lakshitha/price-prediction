"""
FreshLanka - Vegetable Price Prediction API
--------------------------------------------
Serves the trained RandomForestRegressor model (veg_price_model.pkl).

Fixes vs the original version:
  1. CORS enabled so the Node backend / Expo app can call this service.
  2. Vegetable / Region inputs are validated against what the model was
     actually trained on -> unsupported values now return a clear 400
     error instead of silently producing a meaningless prediction.
  3. temperature / rainfall / humidity / crop_yield_score are now OPTIONAL.
     If not supplied, real current weather is fetched live from the free
     Open-Meteo API using each district's coordinates. If that call fails
     (no internet / API down) we fall back to a documented seasonal
     estimate so the endpoint never crashes.
  4. A simple confidence score (0-100) is now returned, based on how much
     the individual trees in the forest agree with each other.
  5. /meta endpoint lets the backend / app ask "what vegetables and
     regions does the model actually support" instead of hardcoding it
     in three different places.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional
import joblib
import numpy as np
import pandas as pd
import requests

app = FastAPI(title="FreshLanka Price Prediction API")

# ── CORS (needed so the farmer-service / Expo app can call this API) ───────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],   # tighten to your real domains once deployed
    allow_methods=["*"],
    allow_headers=["*"],
)

model = joblib.load("veg_price_model.pkl")
feature_cols = joblib.load("feature_cols.pkl")

ALLOWED_VEGETABLES = sorted(c.replace("vegetable_", "") for c in feature_cols if c.startswith("vegetable_"))
ALLOWED_REGIONS = sorted(c.replace("Region_", "") for c in feature_cols if c.startswith("Region_"))

# Approx district coordinates, used to fetch live weather (Open-Meteo, no API key needed)
DISTRICT_COORDS = {
    "Ampara": (7.30, 81.68), "Anuradhapura": (8.31, 80.40), "Badulla": (6.99, 81.06),
    "Batticaloa": (7.72, 81.70), "Colombo": (6.93, 79.85), "Galle": (6.05, 80.22),
    "Gampaha": (7.09, 80.00), "Hambantota": (6.12, 81.12), "Jaffna": (9.66, 80.02),
    "Kalutara": (6.58, 79.96), "Kandy": (7.29, 80.63), "Kegalle": (7.25, 80.35),
    "Kilinochchi": (9.40, 80.40), "Kurunegala": (7.48, 80.36), "Mannar": (8.98, 79.90),
    "Matale": (7.47, 80.62), "Matara": (5.95, 80.55), "Monaragala": (6.87, 81.35),
    "Mullaitivu": (9.27, 80.81), "Nuwara Eliya": (6.97, 80.77), "Polonnaruwa": (7.94, 81.00),
    "Puttalam": (8.03, 79.83), "Ratnapura": (6.68, 80.40), "Trincomalee": (8.57, 81.23),
    "Vavuniya": (8.75, 80.50),
}

# Fallback seasonal averages, used only if the live weather call fails.
FALLBACK_WEATHER = {"temperature": 28.0, "rainfall": 45.0, "humidity": 75.0}
DEFAULT_CROP_YIELD_SCORE = 0.75  # neutral placeholder until real yield data is tracked


class PredictionInput(BaseModel):
    vegetable: str
    region: str
    date: str
    temperature: Optional[float] = None
    rainfall: Optional[float] = None
    humidity: Optional[float] = None
    crop_yield_score: Optional[float] = None
    recent_prices: List[float] = Field(..., min_items=1, description="Last up to 7 known prices, oldest to newest")


def fetch_live_weather(region: str):
    """Fetch current weather for a district from Open-Meteo. Falls back to seasonal defaults on failure."""
    coords = DISTRICT_COORDS.get(region)
    if not coords:
        return FALLBACK_WEATHER
    lat, lon = coords
    try:
        resp = requests.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": lat,
                "longitude": lon,
                "current": "temperature_2m,relative_humidity_2m,precipitation",
            },
            timeout=4,
        )
        resp.raise_for_status()
        cur = resp.json().get("current", {})
        return {
            "temperature": cur.get("temperature_2m", FALLBACK_WEATHER["temperature"]),
            "rainfall": cur.get("precipitation", FALLBACK_WEATHER["rainfall"]),
            "humidity": cur.get("relative_humidity_2m", FALLBACK_WEATHER["humidity"]),
        }
    except Exception:
        return FALLBACK_WEATHER


def model_confidence(input_df: pd.DataFrame) -> float:
    """Rough confidence score: less spread across the forest's trees = higher confidence."""
    tree_preds = np.array([tree.predict(input_df)[0] for tree in model.estimators_])
    mean = tree_preds.mean()
    std = tree_preds.std()
    if mean == 0:
        return 50.0
    spread_pct = (std / abs(mean)) * 100
    confidence = max(40.0, min(97.0, 100 - spread_pct * 4))
    return round(confidence, 1)


@app.post("/predict")
def predict(data: PredictionInput):
    if data.vegetable not in ALLOWED_VEGETABLES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported vegetable '{data.vegetable}'. Supported: {ALLOWED_VEGETABLES}",
        )
    if data.region not in ALLOWED_REGIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported region '{data.region}'. Supported: {ALLOWED_REGIONS}",
        )

    try:
        date = pd.to_datetime(data.date)
    except Exception:
        raise HTTPException(status_code=400, detail="date must be in YYYY-MM-DD format")

    prices = data.recent_prices
    lag_1 = prices[-1]
    lag_7 = prices[0] if len(prices) >= 7 else prices[-1]
    rolling_mean_7 = sum(prices[-7:]) / len(prices[-7:])

    weather = FALLBACK_WEATHER.copy()
    if data.temperature is None or data.rainfall is None or data.humidity is None:
        weather = fetch_live_weather(data.region)

    temperature = data.temperature if data.temperature is not None else weather["temperature"]
    rainfall = data.rainfall if data.rainfall is not None else weather["rainfall"]
    humidity = data.humidity if data.humidity is not None else weather["humidity"]
    crop_yield_score = data.crop_yield_score if data.crop_yield_score is not None else DEFAULT_CROP_YIELD_SCORE

    row = {
        "Temperature (°C)": temperature,
        "Rainfall (mm)": rainfall,
        "Humidity (%)": humidity,
        "Crop Yield Impact Score": crop_yield_score,
        "year": date.year,
        "month": date.month,
        "day": date.day,
        "dayofweek": date.dayofweek,
        "dayofyear": date.dayofyear,
        "lag_1": lag_1,
        "lag_7": lag_7,
        "rolling_mean_7": rolling_mean_7,
        f"vegetable_{data.vegetable}": 1,
        f"Region_{data.region}": 1,
    }

    input_df = pd.DataFrame([row])
    input_df = input_df.reindex(columns=feature_cols, fill_value=0)

    prediction = float(model.predict(input_df)[0])
    confidence = model_confidence(input_df)

    return {
        "predicted_price": round(prediction, 2),
        "confidence": confidence,
        "used_weather": {
            "temperature": temperature, "rainfall": rainfall,
            "humidity": humidity, "crop_yield_score": crop_yield_score,
            "source": "provided" if data.temperature is not None else "live_or_fallback",
        },
    }


@app.get("/meta")
def meta():
    """Lets the backend / app discover what the model actually supports."""
    return {"vegetables": ALLOWED_VEGETABLES, "regions": ALLOWED_REGIONS}


@app.get("/")
def home():
    return {"message": "Vegetable Price Prediction API running"}
