import { useEffect, useRef, useState } from "react";
import { GameEngine } from "./game/GameEngine.js";

export default function App() {
  const canvasRef = useRef(null);
  const minimapRef = useRef(null);
  const engineRef = useRef(null);

  const [hud, setHud] = useState({
    playing: false,
    speedKmh: 0,
    gear: "N",
    nitro: 100,
    coins: 0,
    distanceKm: "0.00",
    topSpeed: 0,
    timeMode: "sunset",
    cameraMode: "Chase",
  });
  const [soundOn, setSoundOn] = useState(true);
  const [scores, setScores] = useState([]);
  const [playerName, setPlayerName] = useState("");
  const [saveMsg, setSaveMsg] = useState("");

  useEffect(() => {
    const engine = new GameEngine(canvasRef.current, minimapRef.current, (data) => setHud(data));
    engineRef.current = engine;

    fetch("/api/scores")
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => Array.isArray(list) && setScores(list))
      .catch(() => {});

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    engineRef.current?.setSound(next);
  }

  async function saveScore(e) {
    e.preventDefault();
    setSaveMsg("Saving…");
    try {
      const res = await fetch("/api/scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: playerName.trim() || "Driver",
          coins: hud.coins,
          distance: parseFloat(hud.distanceKm),
          topSpeed: hud.topSpeed,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setScores(data.leaderboard || []);
        setSaveMsg("Score saved!");
        setTimeout(() => setSaveMsg(""), 2500);
      } else {
        setSaveMsg("Backend offline");
      }
    } catch {
      setSaveMsg("Backend offline");
    }
  }

  const bindTouch = (control) => ({
    onPointerDown: () => engineRef.current?.setTouchControl(control, true),
    onPointerUp: () => engineRef.current?.setTouchControl(control, false),
    onPointerLeave: () => engineRef.current?.setTouchControl(control, false),
    onPointerCancel: () => engineRef.current?.setTouchControl(control, false),
  });

  return (
    <div className="game-root">
      <canvas ref={canvasRef} className="scene-canvas" />

      {!hud.playing && (
        <div className="title-overlay">
          <div className="title-card">
            <span className="pill">Python + React + Three.js</span>
            <h1>HORIZON DRIFT 3D</h1>
            <p className="lead">
              Open-world city driving with animated trees, live traffic, day/sunset/night sky &amp; coin runs.
            </p>
            <button className="play-btn" onClick={() => engineRef.current?.start()}>
              PLAY NOW
            </button>
            <div className="keys-hint">
              <span><b>WASD / Arrows</b> Drive</span>
              <span><b>Shift</b> Nitro</span>
              <span><b>Space</b> Drift</span>
              <span><b>C</b> Camera</span>
              <span><b>N</b> Sky</span>
            </div>

            {scores.length > 0 && (
              <div className="leaderboard">
                <h3>Top Drivers</h3>
                <ul>
                  {scores.slice(0, 5).map((s, i) => (
                    <li key={`${s.name}-${i}`}>
                      <span>#{i + 1} {s.name}</span>
                      <span>{s.coins} coins · {s.distance} km</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {hud.playing && (
        <>
          {/* Top-left stats */}
          <div className="hud top-left">
            <div className="stat">
              <span className="label">COINS</span>
              <span className="value gold">{hud.coins}</span>
            </div>
            <div className="stat">
              <span className="label">DIST</span>
              <span className="value">{hud.distanceKm} km</span>
            </div>
            <div className="stat">
              <span className="label">TOP</span>
              <span className="value">{hud.topSpeed}</span>
            </div>
          </div>

          {/* Top-right controls */}
          <div className="hud top-right">
            <button onClick={() => engineRef.current?.cycleTimeMode()}>
              Sky: {hud.timeMode.toUpperCase()} (N)
            </button>
            <button onClick={() => engineRef.current?.cycleCamera()}>
              Cam: {hud.cameraMode} (C)
            </button>
            <button onClick={() => engineRef.current?.resetCar()}>Reset (R)</button>
            <button onClick={toggleSound}>{soundOn ? "Sound ON" : "Muted"}</button>
          </div>

          {/* Bottom-left mini-map */}
          <div className="minimap-wrap">
            <canvas ref={minimapRef} width={148} height={148} className="minimap" />
            <form onSubmit={saveScore} className="save-row">
              <input
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Name"
                maxLength={18}
              />
              <button type="submit">Save</button>
            </form>
            {saveMsg && <div className="save-msg">{saveMsg}</div>}
          </div>

          {/* Bottom-right speedometer */}
          <div className="speedo">
            <div className="speed-row">
              <span className="speed-num">{hud.speedKmh}</span>
              <div className="speed-meta">
                <span className="gear">G {hud.gear}</span>
                <span className="unit">KM/H</span>
              </div>
            </div>
            <div className="nitro-bar">
              <div className="nitro-fill" style={{ width: `${hud.nitro}%` }} />
            </div>
            <span className="nitro-label">NITRO {hud.nitro}%</span>
          </div>

          {/* Mobile touch controls */}
          <div className="touch-controls">
            <div className="touch-cluster">
              <button {...bindTouch("left")}>◀</button>
              <button {...bindTouch("right")}>▶</button>
            </div>
            <div className="touch-cluster">
              <button className="nitro-btn" {...bindTouch("boost")}>⚡</button>
              <button {...bindTouch("down")}>▼</button>
              <button {...bindTouch("up")}>▲</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
