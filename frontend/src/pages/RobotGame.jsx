import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, useApi } from "../api.js";
import { Card, Loading, PageHeader } from "../components/ui.jsx";

const MOVES = [[-1, 0], [1, 0], [0, -1], [0, 1]]; // up, down, left, right (same order as the backend)
const ARROWS = { up: "↑", down: "↓", left: "←", right: "→" };
const KEYS = { ArrowUp: 0, w: 0, ArrowDown: 1, s: 1, ArrowLeft: 2, a: 2, ArrowRight: 3, d: 3 };
const STATUS = ["on the floor", "carried", "delivered"];

// The warehouse grid. `pkg` = [statusA, statusB]; `trail` = cells the robot has visited.
function Board({ env, robot, pkg, trail, start, onPickStart }) {
  const carried = pkg.filter((s) => s === 1).length;
  return (
    <div className="board" style={{ gridTemplateColumns: `repeat(${env.width}, 1fr)` }}>
      {env.layout.flatMap((line, r) =>
        [...line].map((symbol, c) => {
          const isRobot = robot.row === r && robot.col === c;
          const free = !["#", "A", "B", "D"].includes(symbol);
          const isStart = start && start[0] === r && start[1] === c;
          let content = null, kind = "floor";
          if (symbol === "#") kind = "wall";
          if (symbol === "D") { kind = "drop"; content = <><span className="emoji">🏬</span><small>{pkg.map((s, i) => s === 2 ? `${"AB"[i]}✔` : null).filter(Boolean).join(" ") || "Drop"}</small></>; }
          if ((symbol === "A" || symbol === "B") && pkg["AB".indexOf(symbol)] === 0) { kind = "package"; content = <><span className="emoji">📦</span><small>{symbol}</small></>; }
          return (
            <div key={`${r}-${c}`} className={`cell ${kind} ${free ? "free" : ""} ${isStart ? "start" : ""} ${trail.has(`${r},${c}`) ? "trail" : ""}`}
              onClick={() => free && onPickStart([r, c])} title={free ? "Click to start here" : undefined}>
              {content}
              {isStart && !isRobot && <small className="start-tag">start</small>}
              {isRobot && <div className="robot"><span className="emoji">🤖</span>{carried > 0 && <b className="carry">{carried}</b>}</div>}
            </div>
          );
        })
      )}
    </div>
  );
}

export default function RobotGame() {
  const { data: rl, error } = useApi("/api/rl/metrics");
  const [mode, setMode] = useState("watch");
  const [start, setStart] = useState(null);
  const [demo, setDemo] = useState(null);
  const [demoError, setDemoError] = useState(null);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(250);
  const [game, setGame] = useState(null);

  const env = rl?.environment;
  const rewards = rl?.rewards;
  const maxSteps = rl?.hyperparameters.max_steps ?? 100;
  useEffect(() => { if (env && !start) setStart(env.start); }, [env, start]);

  const newGame = useCallback(() => {
    if (start) setGame({ row: start[0], col: start[1], pkg: [0, 0], steps: 0, reward: 0, done: false, log: [] });
  }, [start]);

  // The trained robot's game from the chosen start (recorded by the backend)
  useEffect(() => {
    if (!start) return;
    setDemoError(null); setFrame(0); setPlaying(false);
    api(`/api/rl/play?row=${start[0]}&col=${start[1]}`).then(setDemo, (e) => setDemoError(e));
    newGame();
  }, [start, newGame]);

  // replay timer
  useEffect(() => {
    if (!playing || !demo) return undefined;
    const timer = setInterval(() => setFrame((f) => { if (f >= demo.frames.length - 1) { setPlaying(false); return f; } return f + 1; }), speed);
    return () => clearInterval(timer);
  }, [playing, demo, speed]);

  // one move by the human player: same rules and rewards as the backend game
  const move = useCallback((dir) => {
    setGame((g) => {
      if (!g || g.done || !env) return g;
      let [row, col] = [g.row + MOVES[dir][0], g.col + MOVES[dir][1]];
      let reward = rewards.step;
      const wall = row < 0 || col < 0 || row >= env.height || col >= env.width || env.layout[row][col] === "#";
      if (wall) { row = g.row; col = g.col; reward += rewards.wall; }
      const pkg = [...g.pkg];
      [env.package_a, env.package_b].forEach((p, i) => { if (row === p[0] && col === p[1] && pkg[i] === 0) { pkg[i] = 1; reward += rewards.pickup; } });
      if (row === env.drop_zone[0] && col === env.drop_zone[1]) pkg.forEach((s, i) => { if (s === 1) { pkg[i] = 2; reward += rewards.deliver; } });
      const finished = pkg[0] === 2 && pkg[1] === 2;
      if (finished) reward += rewards.finish_bonus;
      const steps = g.steps + 1;
      return { row, col, pkg, steps, reward: g.reward + reward, done: finished || steps >= maxSteps, won: finished,
        log: [...g.log, { dir: env.actions[dir], reward }].slice(-6) };
    });
  }, [env, rewards, maxSteps]);

  useEffect(() => {
    if (mode !== "play") return undefined;
    const onKey = (e) => { const dir = KEYS[e.key]; if (dir !== undefined) { e.preventDefault(); move(dir); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, move]);

  const current = demo?.frames[frame];
  const trail = useMemo(() => new Set(mode === "watch" && demo ? demo.frames.slice(0, frame + 1).map((f) => `${f.row},${f.col}`) : []), [mode, demo, frame]);
  const playTrail = useMemo(() => new Set(), []);

  if (!rl || !start) return <Loading error={error} />;
  const watching = mode === "watch";
  const shown = watching ? { row: current?.row ?? start[0], col: current?.col ?? start[1], pkg: current?.packages ?? [0, 0] } : game ?? { row: start[0], col: start[1], pkg: [0, 0] };

  return (
    <>
      <PageHeader title="Warehouse Robot Game" subtitle="Pick up packages A and B and deliver both to the drop zone. The robot was trained with Q-learning; click any floor tile to change the start."
        actions={<Link className="btn" to="/robot/metrics">Q-learning metrics</Link>} />

      <div className="tabs">
        <button className={watching ? "on" : ""} onClick={() => setMode("watch")}>Watch the trained robot</button>
        <button className={!watching ? "on" : ""} onClick={() => { setMode("play"); newGame(); }}>Play it yourself</button>
      </div>

      <div className="split game">
        <Card>
          <Board env={env} robot={shown} pkg={shown.pkg} trail={watching ? trail : playTrail} start={start} onPickStart={setStart} />
          <div className="board-legend">
            <span>🤖 robot</span><span>📦 package A / B</span><span>🏬 delivery zone</span><span className="wall-key">wall</span>
          </div>
        </Card>

        <div className="stack">
          {watching ? (
            <Card title="Replay" subtitle="Recorded game of the trained robot (no exploring, no learning)">
              {demoError && <div className="state error">{demoError.message}</div>}
              {demo && (
                <>
                  <div className="controls">
                    <button className="btn primary" onClick={() => { if (frame >= demo.frames.length - 1) setFrame(0); setPlaying(!playing); }}>{playing ? "⏸ Pause" : "▶ Play"}</button>
                    <button className="btn" onClick={() => { setPlaying(false); setFrame(Math.min(frame + 1, demo.frames.length - 1)); }}>Step →</button>
                    <button className="btn ghost" onClick={() => { setPlaying(false); setFrame(0); }}>Restart</button>
                    <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Speed">
                      <option value={600}>Slow</option><option value={250}>Normal</option><option value={80}>Fast</option>
                    </select>
                  </div>
                  <input className="scrub" type="range" min={0} max={demo.frames.length - 1} value={frame} onChange={(e) => { setPlaying(false); setFrame(Number(e.target.value)); }} />
                  <div className="scoreboard">
                    <div><b>{current.step}</b><span>steps</span></div>
                    <div><b>{current.total_reward}</b><span>total reward</span></div>
                    <div><b>{current.action ? ARROWS[current.action] : "–"}</b><span>last move</span></div>
                    <div><b>{current.reward}</b><span>last reward</span></div>
                  </div>
                  <div className="pkg-status">{current.packages.map((s, i) => <span key={i} className={`pill s${s}`}>Package {"AB"[i]}: {STATUS[s]}</span>)}</div>
                  {frame === demo.frames.length - 1 && (
                    <div className={`verdict ${demo.success ? "good" : "bad"}`}>{demo.success ? `Delivered both packages in ${demo.steps} steps · reward ${demo.total_reward}` : "The robot did not finish"}</div>
                  )}
                </>
              )}
            </Card>
          ) : (
            <Card title="Your turn" subtitle="Use the arrow keys / WASD or the buttons. Beat the robot!">
              {game && (
                <>
                  <div className="scoreboard">
                    <div><b>{game.steps}</b><span>steps (max {maxSteps})</span></div>
                    <div><b>{game.reward}</b><span>total reward</span></div>
                    <div><b>{game.pkg.filter((s) => s >= 1).length}/2</b><span>collected</span></div>
                    <div><b>{game.pkg.filter((s) => s === 2).length}/2</b><span>delivered</span></div>
                  </div>
                  <div className="dpad">
                    <button className="btn" onClick={() => move(0)} aria-label="Up">↑</button>
                    <button className="btn" onClick={() => move(2)} aria-label="Left">←</button>
                    <button className="btn" onClick={() => move(1)} aria-label="Down">↓</button>
                    <button className="btn" onClick={() => move(3)} aria-label="Right">→</button>
                  </div>
                  <button className="btn ghost wide" onClick={newGame}>New game</button>
                  {game.done && (
                    <div className={`verdict ${game.won ? "good" : "bad"}`}>
                      {game.won ? "You delivered both packages!" : "Out of moves."}
                      {demo && <div className="small">You: reward {game.reward} in {game.steps} steps · Robot: reward {demo.total_reward} in {demo.steps} steps — {game.reward >= demo.total_reward ? "you matched or beat the robot 🎉" : "the robot wins this round"}</div>}
                    </div>
                  )}
                </>
              )}
            </Card>
          )}

          <Card title="Rules and rewards">
            <dl className="facts">
              <dt>Each move</dt><dd>{rewards.step}</dd>
              <dt>Walking into a wall</dt><dd>{rewards.wall} extra</dd>
              <dt>Picking up a package</dt><dd>+{rewards.pickup}</dd>
              <dt>Delivering a package</dt><dd>+{rewards.deliver}</dd>
              <dt>Both delivered</dt><dd>+{rewards.finish_bonus} bonus</dd>
            </dl>
          </Card>
        </div>
      </div>

      <Card title="Trained robot · headline results" subtitle="1,000 games from random starting tiles, no exploring">
        <div className="mini-stats five">
          {rl.cards.slice(0, 5).map((c) => <div key={c.metric}><b>{c.display}</b><span>{c.metric}</span></div>)}
        </div>
      </Card>
    </>
  );
}
