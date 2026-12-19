"""Trains the 4 classifiers + K-Means and saves the models and ALL their metrics.

Run once:   python train_models.py

Classifiers (Decision Tree, Naive Bayes, KNN, SVM) are scored on 20% of the sessions they never saw:
    Accuracy, Precision, Recall, F1-score, Confusion Matrix, ROC-AUC, Classification Report (+ the ROC curve points)
K-Means is scored with:
    Inertia (WCSS) and Silhouette Score (+ an elbow table for k = 2..8)
"""
import json
import os
import time
import warnings

warnings.filterwarnings("ignore")

import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import (accuracy_score, classification_report, confusion_matrix, f1_score,
                             precision_score, recall_score, roc_auc_score, roc_curve, silhouette_score)
from sklearn.model_selection import GridSearchCV, StratifiedKFold, cross_val_predict
from sklearn.naive_bayes import GaussianNB
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier

from dataset import (BASE, FEATURES, LABELS, RANDOM_STATE, SOURCE, TARGET, X_test, X_train, cluster_preprocessor, df,
                     preprocessor, y_test, y_train)

MODELS_DIR = os.path.join(BASE, "models")
os.makedirs(MODELS_DIR, exist_ok=True)
folds = StratifiedKFold(n_splits=3, shuffle=True, random_state=RANDOM_STATE)

metrics = {"source": SOURCE}

# ====================================================================================== 1-4. CLASSIFIERS
MODEL_NAMES = {"decision-tree": "Decision Tree", "naive-bayes": "Naive Bayes", "knn": "K-Nearest Neighbors", "svm": "Support Vector Machine"}

candidates = {
    "decision-tree": Pipeline([("prep", clone(preprocessor)),
                               ("model", DecisionTreeClassifier(max_depth=5, min_samples_leaf=50, random_state=RANDOM_STATE))]),
    "naive-bayes": Pipeline([("prep", clone(preprocessor)), ("model", GaussianNB(var_smoothing=0.3))]),
    # KNN: let the computer pick the best number of neighbours (k) with 3-fold cross-validation
    "knn": GridSearchCV(Pipeline([("prep", clone(preprocessor)), ("model", KNeighborsClassifier())]),
                        {"model__n_neighbors": [5, 9, 15, 21, 31], "model__weights": ["uniform", "distance"]},
                        scoring="roc_auc", cv=3, n_jobs=-1),
    "svm": Pipeline([("prep", clone(preprocessor)),
                     ("model", SVC(kernel="rbf", C=1.0, gamma="scale", probability=True, random_state=RANDOM_STATE))]),
}

card_text = {
    "Accuracy": "Percentage of correct predictions",
    "Precision": "How many positive predictions were correct",
    "Recall": "How many actual positives were detected",
    "F1-score": "Balance between precision and recall",
    "ROC-AUC": "How well the model distinguishes between classes",
}

trained = {}
for slug, candidate in candidates.items():
    started = time.time()

    # --- choose the cut-off ("purchase if probability >= cut-off") that best balances catching buyers (recall) and not
    #     flagging non-buyers (Youden's J). It is found with cross-validation on the TRAINING data only.
    cv_probability = cross_val_predict(clone(candidate), X_train, y_train, cv=folds, method="predict_proba", n_jobs=1)[:, 1]
    cv_fpr, cv_tpr, cutoffs = roc_curve(y_train, cv_probability)
    threshold = float(cutoffs[np.argmax(cv_tpr - cv_fpr)])

    # --- train on all training sessions, then predict the unseen test sessions
    candidate.fit(X_train, y_train)
    model = getattr(candidate, "best_estimator_", candidate)  # KNN: the winning pipeline from the grid search
    probability = model.predict_proba(X_test)[:, 1]
    predicted = (probability >= threshold).astype(int)

    accuracy = accuracy_score(y_test, predicted)
    precision = precision_score(y_test, predicted, zero_division=0)
    recall = recall_score(y_test, predicted)
    f1 = f1_score(y_test, predicted)
    auc = roc_auc_score(y_test, probability)
    tn, fp, fn, tp = confusion_matrix(y_test, predicted).ravel()

    fpr, tpr, _ = roc_curve(y_test, probability)
    grid = np.linspace(0, 1, 101)  # 101 points are enough to draw a smooth curve

    metrics[slug] = {
        "model": MODEL_NAMES[slug],
        "threshold": round(threshold, 4),
        "n_train": int(len(y_train)),
        "n_test": int(len(y_test)),
        "baseline_accuracy": round(float((y_test == 0).mean()) * 100, 2),  # accuracy of always answering "No Purchase"
        "training_time_sec": round(time.time() - started, 2),
        "accuracy": round(accuracy * 100, 2),
        "precision": round(precision * 100, 2),
        "recall": round(recall * 100, 2),
        "f1_score": round(f1 * 100, 2),
        "roc_auc": round(auc, 4),
        "cards": [
            {"name": "Accuracy", "value": round(accuracy * 100, 2), "display": f"{accuracy:.1%}", "description": card_text["Accuracy"]},
            {"name": "Precision", "value": round(precision * 100, 2), "display": f"{precision:.1%}", "description": card_text["Precision"]},
            {"name": "Recall", "value": round(recall * 100, 2), "display": f"{recall:.1%}", "description": card_text["Recall"]},
            {"name": "F1-score", "value": round(f1 * 100, 2), "display": f"{f1:.1%}", "description": card_text["F1-score"]},
            {"name": "ROC-AUC", "value": round(auc, 4), "display": f"{auc:.3f}", "description": card_text["ROC-AUC"]},
        ],
        "confusion_matrix": {
            "description": "Correct and incorrect predictions by class",
            "labels": LABELS,
            "matrix": [[int(tn), int(fp)], [int(fn), int(tp)]],  # rows = actual, columns = predicted
            "true_negative": int(tn), "false_positive": int(fp), "false_negative": int(fn), "true_positive": int(tp),
        },
        "roc_curve": {"fpr": grid.round(2).tolist(), "tpr": np.interp(grid, fpr, tpr).round(4).tolist(), "auc": round(auc, 4)},
        "classification_report": classification_report(y_test, predicted, target_names=LABELS, output_dict=True, zero_division=0),
        "classification_report_text": classification_report(y_test, predicted, target_names=LABELS, zero_division=0),
    }

    if slug == "knn":
        metrics[slug]["best_params"] = {k.replace("model__", ""): v for k, v in candidate.best_params_.items()}

    if slug == "decision-tree":  # which columns did the tree rely on? (one-hot columns are added back together)
        importance = {}
        for column_name, value in zip(model.named_steps["prep"].get_feature_names_out(), model.named_steps["model"].feature_importances_):
            column_name = column_name.split("__", 1)[1].replace("missingindicator_", "")
            original = max([c for c in FEATURES if column_name == c or column_name.startswith(c + "_")], key=len)
            importance[original] = importance.get(original, 0.0) + float(value)
        top = pd.Series(importance).sort_values(ascending=False).head(8).items()
        metrics[slug]["feature_importance"] = [{"feature": name, "importance": round(value * 100, 1)} for name, value in top]

    trained[slug] = model
    joblib.dump(model, os.path.join(MODELS_DIR, f"{slug}.joblib"))
    print(f"{MODEL_NAMES[slug]:24s} accuracy {accuracy:6.1%}  precision {precision:6.1%}  recall {recall:6.1%}  "
          f"F1 {f1:6.1%}  AUC {auc:.3f}  cut-off {threshold:.2f}  ({time.time() - started:.0f}s)")

# ====================================================================================== 5. K-MEANS (customer segments)
Z = cluster_preprocessor.fit_transform(df[FEATURES])
K_FINAL = 4

# --- elbow table: try k = 2..8 and record both K-Means metrics for every k
elbow = []
for k in range(2, 9):
    trial = KMeans(n_clusters=k, n_init=10, random_state=RANDOM_STATE).fit(Z)
    elbow.append({"k": k, "inertia": round(float(trial.inertia_), 2),
                  "silhouette": round(float(silhouette_score(Z, trial.labels_, sample_size=4000, random_state=RANDOM_STATE)), 4)})

kmeans = KMeans(n_clusters=K_FINAL, n_init=10, random_state=RANDOM_STATE).fit(Z)
labels = kmeans.labels_
inertia = float(kmeans.inertia_)
silhouette = float(silhouette_score(Z, labels, sample_size=4000, random_state=RANDOM_STATE))

# --- describe every cluster
clustered = df.assign(cluster=labels, is_first_time=df["days_since_last_purchase"].isna().astype(int))
profile = clustered.groupby("cluster").agg(
    size=(TARGET, "size"), purchase_rate=(TARGET, "mean"), trust=("customer_trust", "mean"), perceived_value=("perceived_value", "mean"),
    session_minutes=("session_duration_min", "mean"), pages_viewed=("pages_viewed", "mean"), price=("product_price", "mean"),
    abandon_rate=("past_cart_abandon_rate", "mean"), prev_purchases=("prev_purchase_frequency", "mean"), loyalty_share=("loyalty_member", "mean"),
    first_time_share=("is_first_time", "mean"))
for column in ["purchase_rate", "loyalty_share", "first_time_share"]:
    profile[column] *= 100

# --- give every cluster a readable name (each theme goes to the cluster that is most extreme for it)
cluster_names = {}
free_clusters = list(profile.index)
for theme, column in [("First-time customers", "first_time_share"), ("High-intent shoppers", "purchase_rate"), ("Cart abandoners", "abandon_rate"), ("Engaged browsers", "session_minutes")]:
    winner = profile.loc[free_clusters, column].idxmax()
    cluster_names[int(winner)] = theme
    free_clusters.remove(winner)
for number, leftover in enumerate(free_clusters, start=1):
    cluster_names[int(leftover)] = "Casual shoppers" if len(free_clusters) == 1 else f"Casual shoppers {number}"

cluster_list = [{"cluster": int(c), "name": cluster_names[int(c)], "size": int(row["size"]),
                 "share": round(float(row["size"]) / len(df) * 100, 1),
                 **{key: None if pd.isna(row[key]) else round(float(row[key]), 2)  # None = no data (first-time customers have no history)
                   for key in ["purchase_rate", "trust", "perceived_value", "session_minutes", "pages_viewed", "price", "abandon_rate",
                               "prev_purchases", "loyalty_share", "first_time_share"]}}
                for c, row in profile.iterrows()]

# --- 2-D map of the customers (PCA squeezes all columns into 2 so we can draw them)
pca = PCA(n_components=2, random_state=RANDOM_STATE).fit(Z)
points = np.random.default_rng(RANDOM_STATE).choice(len(Z), size=min(600, len(Z)), replace=False)
xy = pca.transform(Z[points])

metrics["kmeans"] = {
    "model": "K-Means Clustering",
    "k": K_FINAL,
    "n_customers": int(len(df)),
    "inertia": round(inertia, 2),
    "silhouette": round(silhouette, 4),
    "cards": [
        {"name": "Inertia (WCSS)", "value": round(inertia, 2), "display": f"{inertia:,.0f}",
         "description": "Sum of squared distances from every customer to its cluster centre (lower = tighter clusters)"},
        {"name": "Silhouette Score", "value": round(silhouette, 4), "display": f"{silhouette:.3f}",
         "description": "How well separated the clusters are, from -1 to 1 (higher = better)"},
    ],
    "elbow": elbow,
    "clusters": cluster_list,
    "map": [[round(float(a), 3), round(float(b), 3), int(labels[i])] for (a, b), i in zip(xy, points)],
}
joblib.dump({"prep": cluster_preprocessor, "kmeans": kmeans, "pca": pca, "names": [cluster_names[c] for c in range(K_FINAL)]},
            os.path.join(MODELS_DIR, "kmeans.joblib"))
print(f"{'K-Means (k=4)':24s} inertia {inertia:,.0f}  silhouette {silhouette:.3f}  clusters {list(cluster_names.values())}")

# ====================================================================================== DASHBOARD SUMMARY
view = df.assign(loyalty_member=df["loyalty_member"].map({1: "Loyalty member", 0: "Non-member"}))  # readable group names

metrics["dashboard"] = {
    "data_source": SOURCE,
    "total_customers": int(len(df)),
    "intending": int(df[TARGET].sum()),
    "intention_rate": round(float(df[TARGET].mean()) * 100, 2),
    "avg_session_minutes": round(float(df["session_duration_min"].mean()), 1),
    "avg_price": round(float(df["product_price"].mean()), 2),
    "loyalty_share": round(float(df["loyalty_member"].mean()) * 100, 1),
    "first_time_share": round(float(df["days_since_last_purchase"].isna().mean()) * 100, 1),
    "model_comparison": [{"slug": s, "model": MODEL_NAMES[s], **{k: metrics[s][k] for k in ["accuracy", "precision", "recall", "f1_score", "roc_auc"]}} for s in MODEL_NAMES],
    "segments": [{"name": c["name"], "share": c["share"], "purchase_rate": c["purchase_rate"]} for c in cluster_list],
}
for key, column in [("by_category", "product_category"), ("by_device", "device"), ("by_referral", "referral_source"),
                    ("by_payment", "payment_method"), ("by_loyalty", "loyalty_member")]:
    grouped = view.groupby(column)[TARGET].agg(["size", "mean"]).sort_values("mean", ascending=False)
    metrics["dashboard"][key] = [{"name": str(name), "customers": int(r["size"]), "intention_rate": round(float(r["mean"]) * 100, 2)}
                                 for name, r in grouped.iterrows()]

with open(os.path.join(MODELS_DIR, "metrics.json"), "w") as file:
    json.dump(metrics, file, indent=2)
print("Done. Metrics saved to models/metrics.json")
