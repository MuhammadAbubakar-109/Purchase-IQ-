"""Warehouse Robot Game - Reinforcement Learning with Q-Learning.

Run once:   python reinforcement_learning/train_rl.py      (or  python train_all.py)

THE GAME
    A robot (R) moves on a grid. It must pick up package A and package B and bring them to the
    delivery zone (D). It cannot walk through walls (#). Picking up happens automatically when the
    robot steps on a package; delivery happens automatically when it steps on D while carrying one.

    State   : robot row, robot column, status of package A, status of package B
              (package status: 0 = still on the floor, 1 = carried, 2 = delivered)
    Actions : 0 = up, 1 = down, 2 = left, 3 = right
    Rewards : -1 every move, -5 for bumping into a wall, +20 per package picked up,
              +50 per package delivered, +100 bonus when both are delivered

THE LEARNING RULE (Q-learning)
    Q[state, action] = Q[state, action] + ALPHA * (reward + GAMMA * best Q of the next state - Q[state, action])

The script has three phases that share ONE game loop:
    train      epsilon-greedy robot, learns from every move
    evaluation greedy robot (no exploring, no learning) -> the final scores shown on the metrics page
    demo       greedy robot, every move is recorded so the frontend can replay the game
"""
import json
import os
import time

import numpy as np

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS_DIR = os.path.join(BASE, "models")
os.makedirs(MODELS_DIR, exist_ok=True)

# ---------------------------------------------------------------- settings
LAYOUT = [
    "R...#.",
    ".##.A.",
    "....#.",
    ".#B...",
    ".#.##.",
    "...#.D",
]
ACTION_NAMES = ["up", "down", "left", "right"]
MOVES = [(-1, 0), (1, 0), (0, -1), (0, 1)]

TRAIN_EPISODES = 4000
EVAL_EPISODES = 1000
MAX_STEPS = 100            # an episode is cut off after this many moves
ALPHA = 0.1                # learning rate
GAMMA = 0.95               # how much future rewards matter
EPSILON_START = 1.0        # 100% random moves at the beginning ...
EPSILON_MIN = 0.05         # ... down to 5% random moves
EPSILON_DECAY = 0.998      # epsilon is multiplied by this after every training episode
SEED = 42

STEP_REWARD, WALL_PENALTY, PICKUP_REWARD, DELIVER_REWARD, FINISH_BONUS = -1, -5, 20, 50, 100

# ---------------------------------------------------------------- read the map
HEIGHT, WIDTH = len(LAYOUT), len(LAYOUT[0])
WALLS, PACKAGES, FREE_CELLS = set(), [None, None], []
START = DROP = None
for row in range(HEIGHT):
    for col in range(WIDTH):
        symbol = LAYOUT[row][col]
        if symbol == "#":
            WALLS.add((row, col))
        elif symbol == "A":
            PACKAGES[0] = (row, col)
        elif symbol == "B":
            PACKAGES[1] = (row, col)
        elif symbol == "D":
            DROP = (row, col)
        else:
            FREE_CELLS.append((row, col))  # cells where the robot may start
            if symbol == "R":
                START = (row, col)

N_STATES = HEIGHT * WIDTH * 3 * 3
rng = np.random.default_rng(SEED)
q_table = np.zeros((N_STATES, len(ACTION_NAMES)))
epsilon = EPSILON_START

# the demo phase replays one game from the default start and one from every free cell
DEMO_STARTS = [START] + [cell for cell in FREE_CELLS if cell != START]
PHASES = [("train", TRAIN_EPISODES), ("evaluation", EVAL_EPISODES), ("demo", len(DEMO_STARTS))]

logs = {phase: {"reward": [], "steps": [], "success": [], "collected": [], "delivered": []} for phase, _ in PHASES}
epsilon_history = []
demos = {}
phase_seconds = {}

# ================================================================== THE GAME LOOP
for phase, n_episodes in PHASES:
    phase_started = time.time()
    for episode in range(n_episodes):
        if phase == "demo":
            row, col = DEMO_STARTS[episode]
        else:
            row, col = FREE_CELLS[rng.integers(len(FREE_CELLS))]
        package_status = [0, 0]
        total_reward, steps, done = 0, 0, False
        frames = [{"step": 0, "row": row, "col": col, "action": None, "reward": 0, "total_reward": 0, "packages": [0, 0]}]

        while not done and steps < MAX_STEPS:
            state = ((row * WIDTH + col) * 3 + package_status[0]) * 3 + package_status[1]

            # ---- choose an action: explore while training, otherwise take the best known one
            if phase == "train" and rng.random() < epsilon:
                action = int(rng.integers(len(ACTION_NAMES)))
            else:
                best = np.flatnonzero(q_table[state] == q_table[state].max())
                action = int(rng.choice(best))  # ties (e.g. unseen states) are broken randomly

            # ---- move (walls and the grid edge block the robot)
            new_row, new_col = row + MOVES[action][0], col + MOVES[action][1]
            reward = STEP_REWARD
            if not (0 <= new_row < HEIGHT and 0 <= new_col < WIDTH) or (new_row, new_col) in WALLS:
                new_row, new_col = row, col
                reward += WALL_PENALTY

            # ---- pick up packages and deliver them
            for i in range(2):
                if (new_row, new_col) == PACKAGES[i] and package_status[i] == 0:
                    package_status[i] = 1
                    reward += PICKUP_REWARD
            if (new_row, new_col) == DROP:
                for i in range(2):
                    if package_status[i] == 1:
                        package_status[i] = 2
                        reward += DELIVER_REWARD
            done = package_status == [2, 2]
            if done:
                reward += FINISH_BONUS

            # ---- learn (training only)
            new_state = ((new_row * WIDTH + new_col) * 3 + package_status[0]) * 3 + package_status[1]
            if phase == "train":
                future = 0.0 if done else GAMMA * q_table[new_state].max()
                q_table[state, action] += ALPHA * (reward + future - q_table[state, action])

            row, col = new_row, new_col
            total_reward += reward
            steps += 1
            frames.append({"step": steps, "row": row, "col": col, "action": ACTION_NAMES[action], "reward": reward,
                           "total_reward": total_reward, "packages": list(package_status)})

        # ---- write the episode into the log
        logs[phase]["reward"].append(total_reward)
        logs[phase]["steps"].append(steps)
        logs[phase]["success"].append(int(done))
        logs[phase]["collected"].append(sum(1 for s in package_status if s >= 1))
        logs[phase]["delivered"].append(sum(1 for s in package_status if s == 2))
        if phase == "train":
            epsilon_history.append(epsilon)
            epsilon = max(EPSILON_MIN, epsilon * EPSILON_DECAY)
        if phase == "demo":
            demos[f"{DEMO_STARTS[episode][0]},{DEMO_STARTS[episode][1]}"] = {
                "start": list(DEMO_STARTS[episode]), "success": bool(done), "steps": steps, "total_reward": total_reward, "frames": frames}
    phase_seconds[phase] = time.time() - phase_started

training_time = phase_seconds["train"]

# ================================================================== METRICS
summary = {}
for phase in ["train", "evaluation"]:
    reward = np.array(logs[phase]["reward"])
    steps = np.array(logs[phase]["steps"])
    success = np.array(logs[phase]["success"])
    summary[phase] = {
        "episodes": int(len(reward)),
        "success_rate": round(float(success.mean()) * 100, 2),
        "average_reward": round(float(reward.mean()), 2),
        "maximum_reward": int(reward.max()),
        "minimum_reward": int(reward.min()),
        "average_steps": round(float(steps[success == 1].mean()), 2) if success.sum() else None,  # successful episodes only
        "completion_rate": round(float(np.array(logs[phase]["delivered"]).mean()) / 2 * 100, 2),     # packages delivered
        "package_collection_rate": round(float(np.array(logs[phase]["collected"]).mean()) / 2 * 100, 2),
        "average_episode_length": round(float(steps.mean()), 2),
    }
final = summary["evaluation"]
final_epsilon = float(epsilon)

cards = [
    {"metric": "Success Rate (%)", "value": final["success_rate"], "display": f"{final['success_rate']:.1f}%",
     "description": "Percentage of episodes where robot delivers both packages", "desired": "Higher"},
    {"metric": "Average Reward", "value": final["average_reward"], "display": f"{final['average_reward']:.1f}",
     "description": "Average total reward per episode", "desired": "Higher"},
    {"metric": "Maximum Reward", "value": final["maximum_reward"], "display": str(final["maximum_reward"]),
     "description": "Highest reward achieved", "desired": "Higher"},
    {"metric": "Minimum Reward", "value": final["minimum_reward"], "display": str(final["minimum_reward"]),
     "description": "Lowest reward achieved", "desired": "Higher"},
    {"metric": "Average Steps", "value": final["average_steps"], "display": "-" if final["average_steps"] is None else f"{final['average_steps']:.1f}",
     "description": "Average movements needed to complete delivery", "desired": "Lower"},
    {"metric": "Completion Rate (%)", "value": final["completion_rate"], "display": f"{final['completion_rate']:.1f}%",
     "description": "Percentage of successful deliveries", "desired": "Higher"},
    {"metric": "Package Collection Rate (%)", "value": final["package_collection_rate"], "display": f"{final['package_collection_rate']:.1f}%",
     "description": "Percentage of packages successfully collected", "desired": "Higher"},
    {"metric": "Exploration Rate (Epsilon)", "value": round(final_epsilon, 4), "display": f"{final_epsilon:.3f}",
     "description": "Current exploration probability", "desired": "Decays over training"},
    {"metric": "Average Episode Length", "value": final["average_episode_length"], "display": f"{final['average_episode_length']:.1f}",
     "description": "Average steps taken per episode", "desired": "Lower, if successful"},
    {"metric": "Training Time", "value": round(training_time, 2), "display": f"{training_time:.1f} s",
     "description": "Time needed to train the agent", "desired": "-"},
]

# learning curves: one point per 50 training episodes
BLOCK = 50
n_blocks = TRAIN_EPISODES // BLOCK
curve = {
    "episode": [(b + 1) * BLOCK for b in range(n_blocks)],
    "average_reward": np.array(logs["train"]["reward"][: n_blocks * BLOCK]).reshape(n_blocks, BLOCK).mean(axis=1).round(2).tolist(),
    "success_rate": (np.array(logs["train"]["success"][: n_blocks * BLOCK]).reshape(n_blocks, BLOCK).mean(axis=1) * 100).round(1).tolist(),
    "average_steps": np.array(logs["train"]["steps"][: n_blocks * BLOCK]).reshape(n_blocks, BLOCK).mean(axis=1).round(2).tolist(),
    "epsilon": np.array(epsilon_history[: n_blocks * BLOCK]).reshape(n_blocks, BLOCK)[:, -1].round(4).tolist(),
}

rl_metrics = {
    "model": "Q-Learning Warehouse Robot",
    "cards": cards,
    "evaluation": final,
    "training": summary["train"],
    "training_time_sec": round(training_time, 2),
    "final_epsilon": round(final_epsilon, 4),
    "hyperparameters": {"episodes": TRAIN_EPISODES, "max_steps": MAX_STEPS, "alpha": ALPHA, "gamma": GAMMA,
                        "epsilon_start": EPSILON_START, "epsilon_min": EPSILON_MIN, "epsilon_decay": EPSILON_DECAY},
    "rewards": {"step": STEP_REWARD, "wall": WALL_PENALTY, "pickup": PICKUP_REWARD, "deliver": DELIVER_REWARD, "finish_bonus": FINISH_BONUS},
    "learning_curve": curve,
    "environment": {"layout": LAYOUT, "height": HEIGHT, "width": WIDTH, "start": list(START), "package_a": list(PACKAGES[0]),
                    "package_b": list(PACKAGES[1]), "drop_zone": list(DROP), "walls": sorted(list(w) for w in WALLS),
                    "actions": ACTION_NAMES, "legend": {"R": "Robot start", "A": "Package A", "B": "Package B", "D": "Delivery zone", "#": "Wall"}},
}

with open(os.path.join(MODELS_DIR, "rl_metrics.json"), "w") as file:
    json.dump(rl_metrics, file, indent=2)
with open(os.path.join(MODELS_DIR, "rl_demos.json"), "w") as file:
    json.dump(demos, file)
np.save(os.path.join(MODELS_DIR, "q_table.npy"), q_table)

print(f"Q-Learning robot  success {final['success_rate']:.1f}%  avg reward {final['average_reward']:.1f}  "
      f"avg steps {final['average_steps']}  epsilon {final_epsilon:.3f}  training {training_time:.1f}s")
