"""One command to train everything:   python train_all.py
(4 classifiers + K-Means + the Q-learning warehouse robot)"""
import os
import runpy

BASE = os.path.dirname(os.path.abspath(__file__))
runpy.run_path(os.path.join(BASE, "train_models.py"), run_name="__main__")
runpy.run_path(os.path.join(BASE, "reinforcement_learning", "train_rl.py"), run_name="__main__")
