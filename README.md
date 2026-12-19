<<<<<<< HEAD
# PurchaseIQ – Customer Purchase Intention

React frontend (port 5173) + FastAPI backend (port 8000). Four classifiers, K-Means customer segments and a Q-learning warehouse robot.
**The backend has no `def` anywhere**: training scripts are plain top-level scripts and the API lists every endpoint in one `ROUTES` table.

## Run it
```bash
# 1) backend
cd backend
pip install -r requirements.txt
python train_all.py            # trains 4 classifiers + K-Means + the RL robot (about 1 minute)
uvicorn main:app --reload      # http://127.0.0.1:8000  (API docs: /docs)

# 2) frontend (new terminal)
cd frontend
npm install
npm run dev                    # http://localhost:5173  (Vite forwards /api to the backend)
```
Saved models depend on your scikit-learn version, so `train_all.py` creates them on your machine.

## Data
`backend/datasets/purchase_intention.csv` (10,000 customers, 29 features, target `purchase_intention`, 35.6% positive).
Empty values in `customer_rating`, `days_since_last_purchase` and `past_cart_abandon_rate` are filled with the median **and flagged**:
they belong to first-time customers, who intend to buy far less often (16% vs 39%), so "missing" is itself a signal.

## Frontend pages -> API
| Page | Route | Endpoint |
|---|---|---|
| Dashboard | `/` | `GET /api/dashboard` |
| Decision Tree / Naive Bayes / KNN / SVM | `/decision-tree` ... | `POST /api/predict/{slug}` |
| Predict All (Compare) | `/predict-all` | `POST /api/predict/all` |
| K-Means Clustering | `/kmeans` | `POST /api/cluster` |
| Model Metrics (4 classifiers + K-Means) | `/{slug}/metrics`, `/kmeans/metrics` | `GET /api/metrics/{slug}` |
| Warehouse Robot Game | `/robot` | `GET /api/rl/metrics`, `GET /api/rl/play?row=&col=` |
| Q-Learning Metrics | `/robot/metrics` | `GET /api/rl/metrics` |
| Form helpers | (all predict pages) | `GET /api/options`, `GET /api/customers/random?purchased=true` |

## Metrics shown
* **Classifiers:** Accuracy, Precision, Recall, F1-score, Confusion Matrix, ROC-AUC (+ ROC curve), Classification Report. Decision Tree also shows feature importance, KNN its best k.
* **K-Means:** Inertia (WCSS), Silhouette Score, elbow charts for k = 2..8, segment table, customer map.
* **Q-learning robot:** Success Rate, Average / Maximum / Minimum Reward, Average Steps, Completion Rate, Package Collection Rate, Exploration Rate (epsilon), Average Episode Length, Training Time, with description and desired result, plus learning curves.

## Design notes
* 80/20 stratified split; all metrics are measured on the 20% the models never saw. KNN picks `k` with a 3-fold grid search.
* Each classifier's cut-off ("Purchase if probability >= cut-off") is chosen by cross-validation on the training data to balance recall and false alarms (Youden's J). It is returned as `threshold`.
* The data is noisy: expect ~68-70% accuracy and ROC-AUC 0.73-0.76, against 64.5% for always answering "No Purchase".
* **Robot game:** 6x6 warehouse, pick up packages A and B and deliver them to the drop zone. Q-learning (alpha 0.1, gamma 0.95, epsilon 1.0 -> 0.05). Headline metrics come from 1,000 greedy games from random start tiles. In the frontend you can replay the trained robot from any start tile or play it yourself with the same rules and rewards.
* Success Rate = both packages delivered; Completion Rate = share of the 2 packages delivered; Package Collection Rate = share picked up; Average Steps counts successful games only.
=======
# Purchase-IQ-
Purchase IQ – A smart purchasing platform for managing and optimizing purchases.
>>>>>>> a275df67d87b051ceaeccc4a94ba688da94c62c1
