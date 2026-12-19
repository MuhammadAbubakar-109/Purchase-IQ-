"""PurchaseIQ API.

Start:  uvicorn main:app --reload          Docs: http://127.0.0.1:8000/docs

Every endpoint is listed in ONE table (ROUTES) near the bottom: path, HTTP method, a one-line handler, and the
types of its inputs. There are no `def` functions in this project.
"""
import json
import os
from typing import Literal

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from dataset import BINARY, LABELS, NUMERIC, SOURCE, TARGET, df

BASE = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE, "models")

if not os.path.exists(f"{MODELS_DIR}/metrics.json") or not os.path.exists(f"{MODELS_DIR}/rl_metrics.json"):
    raise SystemExit("Models not found. Run this first (inside the backend folder):  python train_all.py")

# ---------------------------------------------------------------- load everything once at start-up
METRICS = json.load(open(f"{MODELS_DIR}/metrics.json"))
RL_METRICS = json.load(open(f"{MODELS_DIR}/rl_metrics.json"))
RL_DEMOS = json.load(open(f"{MODELS_DIR}/rl_demos.json"))

MODEL_NAMES = {"decision-tree": "Decision Tree", "naive-bayes": "Naive Bayes", "knn": "K-Nearest Neighbors", "svm": "Support Vector Machine"}
CLASSIFIERS = {slug: joblib.load(f"{MODELS_DIR}/{slug}.joblib") for slug in MODEL_NAMES}
THRESHOLDS = {slug: METRICS[slug]["threshold"] for slug in MODEL_NAMES}  # purchase if probability >= this
KMEANS = joblib.load(f"{MODELS_DIR}/kmeans.joblib")

ClassifierSlug = Literal["decision-tree", "naive-bayes", "knn", "svm"]
MetricsSlug = Literal["decision-tree", "naive-bayes", "knn", "svm", "kmeans"]


class CustomerInput(BaseModel):
    """One customer visit. Every field has a default, so the frontend only has to send what it has.
    The three fields marked "optional" may be null: first-time customers have no purchase history."""
    age: int = Field(34, ge=16, le=100, description="Customer age")
    device: str = Field("Mobile", description="Mobile, Desktop or Tablet")
    product_category: str = Field("Fashion", description="Category of the product being viewed")
    customer_trust: float = Field(3.6, ge=1, le=5, description="Trust in the store (1-5)")
    perceived_value: float = Field(3.4, ge=1, le=5, description="Perceived value for money (1-5)")
    perceived_product_quality: float = Field(3.7, ge=1, le=5, description="Perceived product quality (1-5)")
    payment_security: float = Field(3.8, ge=1, le=5, description="Feeling of payment security (1-5)")
    convenience: float = Field(3.8, ge=1, le=5, description="Shopping convenience (1-5)")
    website_usability: float = Field(3.9, ge=1, le=5, description="Website usability (1-5)")
    delivery_convenience: float = Field(3.6, ge=1, le=5, description="Delivery convenience (1-5)")
    return_policy_score: float = Field(3.4, ge=1, le=5, description="Return policy score (1-5)")
    price_sensitivity: float = Field(3.3, ge=1, le=5, description="Price sensitivity (1-5)")
    product_price: float = Field(52.0, ge=0, description="Product price")
    discount_pct: int = Field(4, ge=0, le=100, description="Discount offered, in percent")
    customer_rating: float | None = Field(4.1, ge=1, le=5, description="Average rating of the product (optional)")
    num_reviews: int = Field(136, ge=0, description="Number of product reviews")
    session_duration_min: float = Field(5.2, ge=0, description="Minutes spent in the session")
    pages_viewed: int = Field(7, ge=0, description="Pages viewed in the session")
    loyalty_member: int = Field(0, ge=0, le=1, description="1 = loyalty programme member")
    days_since_last_purchase: float | None = Field(31.0, ge=0, description="Days since the last purchase (optional, null = first-time customer)")
    past_cart_abandon_rate: float | None = Field(0.41, ge=0, le=1, description="Share of past carts abandoned (optional, null = first-time customer)")
    free_shipping_offered: int = Field(0, ge=0, le=1, description="1 = free shipping offered")
    est_delivery_days: int = Field(4, ge=0, description="Estimated delivery time in days")
    email_engaged: int = Field(0, ge=0, le=1, description="1 = opens the store's emails")
    referral_source: str = Field("Search", description="How the customer arrived")
    payment_method: str = Field("Credit card", description="Preferred payment method")
    prev_purchase_frequency: int = Field(2, ge=0, description="Number of previous purchases")
    items_in_cart: int = Field(3, ge=0, le=20, description="Items currently in the cart")


# ---------------------------------------------------------------- values the frontend needs for its forms
OPTIONS = {
    "devices": sorted(df["device"].unique().tolist()),
    "product_categories": sorted(df["product_category"].unique().tolist()),
    "referral_sources": sorted(df["referral_source"].unique().tolist()),
    "payment_methods": sorted(df["payment_method"].unique().tolist()),
    "numeric_ranges": {c: {"min": float(df[c].min()), "max": float(df[c].max()), "median": float(df[c].median()), "mean": round(float(df[c].mean()), 4)} for c in NUMERIC},
    "defaults": CustomerInput().model_dump(),
}

# ---------------------------------------------------------------- tiny building blocks used by the route table
to_frame = lambda data: pd.DataFrame([data.model_dump()]).astype({c: "float64" for c in NUMERIC + BINARY})  # None -> NaN

classify = lambda slug, data: {
    "model": MODEL_NAMES[slug],
    "prediction": LABELS[int((p := float(CLASSIFIERS[slug].predict_proba(to_frame(data))[0, 1])) >= THRESHOLDS[slug])],
    "will_purchase": p >= THRESHOLDS[slug],
    "purchase_probability": round(p * 100, 2),
    "no_purchase_probability": round((1 - p) * 100, 2),
    "threshold": THRESHOLDS[slug],
}

compare_all = lambda data: {
    "predictions": (results := [{"slug": slug, **classify(slug, data)} for slug in MODEL_NAMES]),
    "purchase_votes": (votes := sum(r["will_purchase"] for r in results)),
    "total_models": len(results),
    "consensus": LABELS[int(votes * 2 > len(results))] if votes * 2 != len(results) else "Split decision",
    "average_purchase_probability": round(sum(r["purchase_probability"] for r in results) / len(results), 2),
}

segment = lambda data: {
    "cluster": (c := int(KMEANS["kmeans"].predict((z := KMEANS["prep"].transform(to_frame(data))))[0])),
    "segment": KMEANS["names"][c],
    "point": KMEANS["pca"].transform(z)[0].round(3).tolist(),
    "distance_to_centre": round(float(KMEANS["kmeans"].transform(z)[0][c]), 3),
    "profile": METRICS["kmeans"]["clusters"][c],
    "clusters": METRICS["kmeans"]["clusters"],
    "map": METRICS["kmeans"]["map"],
}

random_customer = lambda purchased=None: {
    "customer": json.loads((s := (df if purchased is None else df[df[TARGET] == int(purchased)]).sample(1)).drop(columns=TARGET).to_json(orient="records"))[0],
    "actual_purchase": bool(s[TARGET].iloc[0]),
}

robot_game = lambda row, col: RL_DEMOS.get(f"{row},{col}") or JSONResponse(
    status_code=404, content={"detail": f"No free cell at row {row}, column {col}. See /api/rl/environment for the map."})

# ---------------------------------------------------------------- the app
app = FastAPI(title="PurchaseIQ API", description="Customer purchase intention: 4 classifiers, K-Means segments and a Q-learning warehouse robot.")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
                   allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+", allow_methods=["*"], allow_headers=["*"])

# (path, methods, handler, input types, short description)
ROUTES = [
    # ---- general
    ("/", ["GET"], lambda: {"app": "PurchaseIQ", "docs": "/docs", "data_source": SOURCE}, {}, "API home"),
    ("/api/health", ["GET"], lambda: {"status": "ok", "data_source": SOURCE, "sessions": len(df)}, {}, "Health check"),
    ("/api/options", ["GET"], lambda: OPTIONS, {}, "Dropdown values, slider ranges and default form values"),
    ("/api/dashboard", ["GET"], lambda: METRICS["dashboard"], {}, "Dashboard numbers: totals, purchase rate by month / visitor, model comparison"),
    ("/api/customers/random", ["GET"], random_customer, {"purchased": bool | None}, "A real customer session to auto-fill the form"),
    # ---- predict
    ("/api/predict/all", ["POST"], compare_all, {"data": CustomerInput}, "Predict with all 4 models and compare"),
    ("/api/predict/{slug}", ["POST"], classify, {"slug": ClassifierSlug, "data": CustomerInput}, "Predict with one model"),
    ("/api/cluster", ["POST"], segment, {"data": CustomerInput}, "K-Means: which customer segment is this?"),
    # ---- model metrics
    ("/api/metrics", ["GET"], lambda: {k: METRICS[k] for k in MetricsSlug.__args__}, {}, "Metrics of every model"),
    ("/api/metrics/{slug}", ["GET"], lambda slug: METRICS[slug], {"slug": MetricsSlug}, "Metrics of one model"),
    # ---- reinforcement learning
    ("/api/rl/metrics", ["GET"], lambda: RL_METRICS, {}, "Q-learning robot metrics and learning curves"),
    ("/api/rl/environment", ["GET"], lambda: RL_METRICS["environment"], {}, "The warehouse map"),
    ("/api/rl/play", ["GET"], robot_game, {"row": int, "col": int}, "Replay the trained robot from a starting cell, move by move"),
]

for path, methods, handler, input_types, summary in ROUTES:
    handler.__annotations__ = input_types  # tells FastAPI what each input is (query, path or JSON body)
    app.add_api_route(path, handler, methods=methods, summary=summary, name=summary)
