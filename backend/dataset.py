"""Loads the customer purchase-intention data and prepares everything the other scripts share.

Importing this file gives you:
    df                                   the clean table (one row = one customer visit)
    X_train, X_test, y_train, y_test     an 80 / 20 split (same rows every time)
    preprocessor                         turns raw columns into numbers for the classifiers
    cluster_preprocessor                 a smaller version used by K-Means
"""
import os

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, OneHotEncoder, StandardScaler

BASE = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(BASE, "datasets", "purchase_intention.csv")

RANDOM_STATE = 42
TEST_SIZE = 0.2
TARGET = "purchase_intention"  # 1 = the customer intends to purchase
LABELS = ["No Purchase", "Purchase"]

# skewed numbers (long right tail) get log1p before scaling; the 1-5 survey scores only get scaled
LOG_NUMERIC = ["product_price", "num_reviews", "session_duration_min", "pages_viewed", "days_since_last_purchase",
               "est_delivery_days", "prev_purchase_frequency"]
PLAIN_NUMERIC = ["age", "customer_trust", "perceived_value", "perceived_product_quality", "payment_security", "convenience",
                 "website_usability", "delivery_convenience", "return_policy_score", "price_sensitivity", "discount_pct",
                 "customer_rating", "past_cart_abandon_rate", "items_in_cart"]
NUMERIC = PLAIN_NUMERIC + LOG_NUMERIC
BINARY = ["loyalty_member", "free_shipping_offered", "email_engaged"]
CATEGORICAL = ["device", "product_category", "referral_source", "payment_method"]
FEATURES = NUMERIC + BINARY + CATEGORICAL
MISSING_OK = ["customer_rating", "days_since_last_purchase", "past_cart_abandon_rate"]  # empty for first-time customers / unrated products

# ---------------------------------------------------------------- read the file
if not os.path.exists(CSV_PATH):
    raise SystemExit(f"Dataset not found. Put the CSV at {CSV_PATH}")

df = pd.read_csv(CSV_PATH)
missing_columns = [c for c in FEATURES + [TARGET] if c not in df.columns]
if missing_columns:
    raise SystemExit(f"{CSV_PATH} is missing these columns: {missing_columns}")

df = df[FEATURES + [TARGET]].drop_duplicates().reset_index(drop=True)
df[TARGET] = df[TARGET].astype(int)
SOURCE = "real"
print(f"Loaded {len(df)} customers, {df[TARGET].mean():.1%} intend to purchase")

X_train, X_test, y_train, y_test = train_test_split(
    df[FEATURES], df[TARGET], test_size=TEST_SIZE, random_state=RANDOM_STATE, stratify=df[TARGET])

# ---------------------------------------------------------------- number preparation
# Empty values are filled with the median AND flagged (add_indicator): "no previous purchase" is itself a strong signal.
plain_steps = Pipeline([("fill", SimpleImputer(strategy="median", add_indicator=True)), ("scale", StandardScaler())])
log_steps = Pipeline([("fill", SimpleImputer(strategy="median", add_indicator=True)),
                      ("log", FunctionTransformer(np.log1p, feature_names_out="one-to-one")), ("scale", StandardScaler())])

preprocessor = ColumnTransformer([
    ("plain", plain_steps, PLAIN_NUMERIC),
    ("log", log_steps, LOG_NUMERIC),
    ("flag", "passthrough", BINARY),
    ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), CATEGORICAL),
])

cluster_preprocessor = ColumnTransformer([
    ("plain", plain_steps, PLAIN_NUMERIC),
    ("log", log_steps, LOG_NUMERIC),
    ("flag", "passthrough", BINARY),
    ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["device"]),
])
