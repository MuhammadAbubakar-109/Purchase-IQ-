
import os
import json
import joblib
import numpy as np
import pandas as pd

from sklearn.tree import DecisionTreeClassifier
from sklearn.naive_bayes import GaussianNB
from sklearn.neighbors import KNeighborsClassifier
from sklearn.svm import SVC
from sklearn.cluster import KMeans

from sklearn.metrics import (
    accuracy_score, precision_score, recall_score,
    f1_score, confusion_matrix, roc_auc_score,
    roc_curve, classification_report, silhouette_score
)

from dataset import (
    BASE, FEATURES, LABELS, RANDOM_STATE, SOURCE, TARGET,
    X_train, X_test, y_train, y_test,
    preprocessor, cluster_preprocessor, df
)


# ==================================================
# 1. CREATE MODELS FOLDER
# ==================================================

MODELS_DIR = os.path.join(BASE, "models")
os.makedirs(MODELS_DIR, exist_ok=True)

metrics = {}


# ==================================================
# 2. DEFINE CLASSIFIERS
# ==================================================

models = {
    "decision-tree": DecisionTreeClassifier(max_depth=5, random_state=RANDOM_STATE),
    "naive-bayes": GaussianNB(),
    "knn": KNeighborsClassifier(n_neighbors=5),
    "svm": SVC(probability=True, random_state=RANDOM_STATE)
}


# ==================================================
# 3. PREPROCESS DATA
# ==================================================

X_train = preprocessor.fit_transform(X_train)
X_test = preprocessor.transform(X_test)


# ==================================================
# 4. TRAIN CLASSIFIERS
# ==================================================

for name, model in models.items():

    print("Training:", name)

    model.fit(X_train, y_train)

    joblib.dump(
        {"prep": preprocessor, "model": model},
        os.path.join(MODELS_DIR, name + ".joblib")
    )


# ==================================================
# 5. EVALUATE CLASSIFIERS
# ==================================================

for name, model in models.items():

    print("\nEvaluating:", name)

    probability = model.predict_proba(X_test)[:, 1]
    prediction = (probability >= 0.5).astype(int)

    accuracy = accuracy_score(y_test, prediction)
    precision = precision_score(y_test, prediction, zero_division=0)
    recall = recall_score(y_test, prediction, zero_division=0)
    f1 = f1_score(y_test, prediction, zero_division=0)
    auc = roc_auc_score(y_test, probability)

    matrix = confusion_matrix(y_test, prediction, labels=[0, 1])

    fpr, tpr, thresholds = roc_curve(y_test, probability)

    report = classification_report(
        y_test,
        prediction,
        target_names=LABELS,
        output_dict=True,
        zero_division=0
    )

    metrics[name] = {
        "accuracy": round(accuracy * 100, 2),
        "precision": round(precision * 100, 2),
        "recall": round(recall * 100, 2),
        "f1_score": round(f1 * 100, 2),
        "roc_auc": round(auc, 4),
        "threshold": 0.5,
        "confusion_matrix": matrix.tolist(),
        "roc_curve": {
            "fpr": fpr.tolist(),
            "tpr": tpr.tolist()
        },
        "classification_report": report
    }

    print("Accuracy:", round(accuracy * 100, 2), "%")
    print("Precision:", round(precision * 100, 2), "%")
    print("Recall:", round(recall * 100, 2), "%")
    print("F1 Score:", round(f1 * 100, 2), "%")
    print("ROC-AUC:", round(auc, 4))
    print("Confusion Matrix:\n", matrix)


# ==================================================
# 6. TRAIN K-MEANS
# ==================================================

print("\nTraining K-Means")

Z = cluster_preprocessor.fit_transform(df[FEATURES])

kmeans = KMeans(
    n_clusters=4,
    random_state=RANDOM_STATE,
    n_init=10
)

labels = kmeans.fit_predict(Z)


# ==================================================
# 7. EVALUATE K-MEANS
# ==================================================

inertia = kmeans.inertia_

silhouette = silhouette_score(
    Z,
    labels,
    sample_size=4000,
    random_state=RANDOM_STATE
)

print("Inertia:", inertia)
print("Silhouette Score:", silhouette)


# ==================================================
# 8. ELBOW METHOD
# ==================================================

elbow = []

for k in range(2, 9):

    model = KMeans(
        n_clusters=k,
        random_state=RANDOM_STATE,
        n_init=10
    )

    model.fit(Z)

    elbow.append({
        "k": k,
        "inertia": float(model.inertia_)
    })


# ==================================================
# 9. CLUSTER PROFILES
# ==================================================

clustered = df.copy()
clustered["cluster"] = labels

profile = clustered.groupby("cluster").agg({
    TARGET: "mean",
    "customer_trust": "mean",
    "perceived_value": "mean",
    "session_duration_min": "mean",
    "pages_viewed": "mean",
    "product_price": "mean"
})

profile = profile.round(2)

print("\nCluster Profiles:")
print(profile)


# ==================================================
# 10. SAVE K-MEANS MODEL
# ==================================================

joblib.dump(
    {
        "prep": cluster_preprocessor,
        "model": kmeans
    },
    os.path.join(MODELS_DIR, "kmeans.joblib")
)


# ==================================================
# 11. SAVE K-MEANS METRICS
# ==================================================

metrics["kmeans"] = {
    "inertia": float(inertia),
    "silhouette": float(silhouette),
    "elbow": elbow,
    "clusters": profile.to_dict()
}


# ==================================================
# 12. SAVE ALL METRICS
# ==================================================

metrics["dashboard"] = {
    "source": SOURCE,
    "total_customers": int(len(df)),
    "purchase_intentions": int(df[TARGET].sum()),
    "intention_rate": round(float(df[TARGET].mean()) * 100, 2)
}


with open(os.path.join(MODELS_DIR, "metrics.json"), "w") as file:
    json.dump(metrics, file, indent=2)


print("\nAll models trained successfully!")
print("All metrics saved!")
