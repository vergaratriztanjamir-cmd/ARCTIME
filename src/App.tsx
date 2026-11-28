
import { useEffect, useRef, useState } from "react";
import {
  Timer,
  BarChart3,
  History,
  Settings,
  Shuffle,
  Trophy,
  RotateCcw,
  X,
  Trash2,
} from "lucide-react";

type TimerPhase = "idle" | "holding" | "ready" | "running";

type Solve = {
  id: string;
  timeMs: number;
  timestamp: number;
};

const SOLVES_KEY = "arctime-solves";

function formatTime(milliseconds: number) {
  const totalSeconds = milliseconds / 1000;

  if (totalSeconds >= 60) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = (totalSeconds % 60).toFixed(2);
    return `${minutes}:${seconds.padStart(5, "0")}`;
  }

  return totalSeconds.toFixed(2);
}

function readSetting(key: string, fallback: number) {
  try {
    const saved = localStorage.getItem(key);
    if (saved === null) return fallback;

    const value = Number(saved);
    return Number.isFinite(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function readSolves(): Solve[] {
  try {
    const saved = localStorage.getItem(SOLVES_KEY);

    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (solve): solve is Solve =>
        solve !== null &&
        typeof solve === "object" &&
        typeof solve.id === "string" &&
        typeof solve.timeMs === "number" &&
        Number.isFinite(solve.timeMs) &&
        solve.timeMs >= 0 &&
        typeof solve.timestamp === "number"
    );
  } catch {
    return [];
  }
}

function calculateAverage(solves: Solve[], count: number) {
  if (solves.length < count) return null;

  const recent = solves
    .slice(0, count)
    .map((solve) => solve.timeMs)
    .sort((a, b) => a - b);

  const middle = recent.slice(1, -1);
  const average =
    middle.reduce((total, time) => total + time, 0) /
    middle.length;

  return average;
}

function App() {
  const [elapsed, setElapsed] = useState(0);
  const [phase, setPhaseState] = useState<TimerPhase>("idle");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [buttonWidth, setButtonWidth] = useState(() =>
    readSetting("arctime-button-width", 100)
  );

  const [buttonHeight, setButtonHeight] = useState(() =>
    readSetting("arctime-button-height", 100)
  );

  const [solves, setSolves] = useState<Solve[]>(readSolves);

  const phaseRef = useRef<TimerPhase>("idle");
  const startedAt = useRef(0);
  const holdTimeout = useRef<number | null>(null);
  const animationFrame = useRef<number | null>(null);

  const setPhase = (next: TimerPhase) => {
    phaseRef.current = next;
    setPhaseState(next);
  };

  const clearHold = () => {
    if (holdTimeout.current !== null) {
      window.clearTimeout(holdTimeout.current);
      holdTimeout.current = null;
    }
  };

  const startTimer = () => {
    clearHold();
    setElapsed(0);
    startedAt.current = performance.now();
    setPhase("running");
  };

  const stopTimer = () => {
    if (phaseRef.current !== "running") return;

    const finalTime = performance.now() - startedAt.current;
    const timestamp = Date.now();

    setElapsed(finalTime);

    setSolves((current) => [
      {
        id: `${timestamp}-${Math.random()}`,
        timeMs: finalTime,
        timestamp,
      },
      ...current,
    ]);

    setPhase("idle");
  };

  const beginHold = () => {
    if (phaseRef.current === "running") {
      stopTimer();
      return;
    }

    if (phaseRef.current !== "idle") return;

    setPhase("holding");

    holdTimeout.current = window.setTimeout(() => {
      if (phaseRef.current === "holding") {
        setPhase("ready");
      }
    }, 350);
  };

  const finishHold = () => {
    clearHold();

    if (phaseRef.current === "ready") {
      startTimer();
    } else if (phaseRef.current === "holding") {
      setPhase("idle");
    }
  };

  const cancelHold = () => {
    clearHold();

    if (
      phaseRef.current === "holding" ||
      phaseRef.current === "ready"
    ) {
      setPhase("idle");
    }
  };

  const resetTimer = () => {
    clearHold();
    setPhase("idle");
    setElapsed(0);
  };

  const deleteSolve = (id: string) => {
    setSolves((current) =>
      current.filter((solve) => solve.id !== id)
    );
  };

  const clearSession = () => {
    if (solves.length === 0) return;

    const confirmed = window.confirm(
      "Delete all solves in this session? This cannot be undone."
    );

    if (confirmed) {
      setSolves([]);
    }
  };

  useEffect(() => {
    if (phase !== "running") return;

    const update = () => {
      setElapsed(performance.now() - startedAt.current);
      animationFrame.current = requestAnimationFrame(update);
    };

    animationFrame.current = requestAnimationFrame(update);

    return () => {
      if (animationFrame.current !== null) {
        cancelAnimationFrame(animationFrame.current);
      }
    };
  }, [phase]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;

      const target = event.target as HTMLElement;

      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }

      event.preventDefault();
      beginHold();
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      event.preventDefault();
      finishHold();
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      clearHold();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "arctime-button-width",
        String(buttonWidth)
      );
      localStorage.setItem(
        "arctime-button-height",
        String(buttonHeight)
      );
    } catch {
      // Settings remain usable if local storage is unavailable.
    }
  }, [buttonWidth, buttonHeight]);

  useEffect(() => {
    try {
      localStorage.setItem(SOLVES_KEY, JSON.stringify(solves));
    } catch {
      // The timer can still operate if storage is unavailable.
    }
  }, [solves]);

  const buttonLabel = {
    idle: "HOLD TO START",
    holding: "KEEP HOLDING...",
    ready: "RELEASE TO START",
    running: "TAP TO STOP",
  }[phase];

  const bestSolve =
    solves.length > 0
      ? Math.min(...solves.map((solve) => solve.timeMs))
      : null;

  const ao5 = calculateAverage(solves, 5);
  const ao12 = calculateAverage(solves, 12);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">A</div>
          <div>
            <h1>ARCTIME</h1>
            <span>YOUR CUBING. YOUR STYLE.</span>
          </div>
        </div>

        <button
          className="icon-button"
          aria-label="Timer settings"
          type="button"
          onClick={() => setSettingsOpen(!settingsOpen)}
        >
          <Settings size={21} />
        </button>
      </header>

      {settingsOpen && (
        <section className="timer-settings">
          <div className="settings-heading">
            <div>
              <span className="eyebrow">PERSONALIZATION</span>
              <h3>Timer Button Settings</h3>
            </div>

            <button
              className="icon-button"
              type="button"
              aria-label="Close settings"
              onClick={() => setSettingsOpen(false)}
            >
              <X size={19} />
            </button>
          </div>

          <label className="setting-control">
            <span>
              Button width <strong>{buttonWidth}%</strong>
            </span>

            <input
              type="range"
              min="50"
              max="100"
              step="5"
              value={buttonWidth}
              onChange={(event) =>
                setButtonWidth(Number(event.target.value))
              }
            />
          </label>

          <label className="setting-control">
            <span>
              Button height <strong>{buttonHeight}px</strong>
            </span>

            <input
              type="range"
              min="64"
              max="180"
              step="4"
              value={buttonHeight}
              onChange={(event) =>
                setButtonHeight(Number(event.target.value))
              }
            />
          </label>

          <button
            className="secondary-button settings-reset"
            type="button"
            onClick={() => {
              setButtonWidth(100);
              setButtonHeight(100);
            }}
          >
            <RotateCcw size={16} />
            Reset button size
          </button>
        </section>
      )}

      <section className="welcome-section">
        <div>
          <span className="eyebrow">SPEEDCUBING TIMER</span>
          <h2>Ready to solve?</h2>
          <p>Your next personal best starts here.</p>
        </div>

        <div className="puzzle-selector">
          <span>PUZZLE</span>
          <strong>3×3×3</strong>
        </div>
      </section>

      <section className="timer-card">
        <div className="timer-heading">
          <span>
            <Timer size={16} />
            {phase === "running" ? "TIMER RUNNING" : "CURRENT TIME"}
          </span>

          <span className="timer-status">
            {phase === "ready"
              ? "READY!"
              : phase === "holding"
                ? "HOLD"
                : phase === "running"
                  ? "LIVE"
                  : "IDLE"}
          </span>
        </div>

        <div
          className={`timer-display ${
            phase === "running" ? "is-running" : ""
          }`}
        >
          {formatTime(elapsed)}
        </div>

        <p className="timer-instruction">
          {phase === "running"
            ? "TAP BUTTON TO STOP"
            : "HOLD THE BUTTON UNTIL GREEN, THEN RELEASE"}
        </p>

        <div className="start-button-wrap">
          <button
            type="button"
            className={`hold-start-button phase-${phase}`}
            style={{
              width: `${buttonWidth}%`,
              height: `${buttonHeight}px`,
            }}
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(
                event.pointerId
              );
              beginHold();
            }}
            onPointerUp={finishHold}
            onPointerCancel={cancelHold}
            onContextMenu={(event) => event.preventDefault()}
            aria-label={buttonLabel}
          >
            {buttonLabel}
          </button>
        </div>

        <div className="timer-actions">
          <button
            className="secondary-button"
            type="button"
            onClick={resetTimer}
          >
            <RotateCcw size={17} />
            Reset
          </button>
        </div>
      </section>

      <section className="scramble-card">
        <div className="section-heading">
          <div>
            <span className="eyebrow">NEXT CHALLENGE</span>
            <h3>Scramble</h3>
          </div>

          <button
            className="icon-button"
            type="button"
            aria-label="Generate another scramble"
            disabled
            title="Scramble generation coming soon"
          >
            <Shuffle size={19} />
          </button>
        </div>

        <p className="scramble-text">
          R U R' U' F2 L D2 R2 U2 F' L2
        </p>

        <div className="scramble-footer">
          <span>DEMO SCRAMBLE</span>
          <span>3×3×3</span>
        </div>
      </section>

      <section className="stats-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">YOUR PERFORMANCE</span>
            <h3>Statistics</h3>
          </div>

          <BarChart3 size={21} />
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <span>AO5</span>
            <strong>
              {ao5 === null ? "--" : formatTime(ao5)}
            </strong>
            <small>Average of 5</small>
          </div>

          <div className="stat-card">
            <span>AO12</span>
            <strong>
              {ao12 === null ? "--" : formatTime(ao12)}
            </strong>
            <small>Average of 12</small>
          </div>

          <div className="stat-card">
            <span>BEST</span>
            <strong>
              {bestSolve === null
                ? "--"
                : formatTime(bestSolve)}
            </strong>
            <small>Personal best</small>
          </div>

          <div className="stat-card">
            <span>SOLVES</span>
            <strong>{solves.length}</strong>
            <small>Total recorded</small>
          </div>
        </div>
      </section>

      <section className="history-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">SESSION</span>
            <h3>Recent solves</h3>
          </div>

          <History size={21} />
        </div>

        {solves.length === 0 ? (
          <div className="empty-history">
            <Trophy size={30} />
            <strong>No solves yet</strong>
            <span>
              Your completed solves will appear here.
            </span>
          </div>
        ) : (
          <>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginBottom: "12px",
              }}
            >
              <button
                className="secondary-button"
                type="button"
                onClick={clearSession}
              >
                <Trash2 size={15} />
                Clear session
              </button>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "9px",
              }}
            >
              {solves.map((solve, index) => (
                <div
                  key={solve.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    padding: "14px",
                    border: "1px solid var(--border)",
                    borderRadius: "15px",
                    background: "var(--surface)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "14px",
                      minWidth: 0,
                    }}
                  >
                    <span
                      style={{
                        color: "var(--muted)",
                        fontSize: "12px",
                        minWidth: "22px",
                      }}
                    >
                      #{solves.length - index}
                    </span>

                    <div>
                      <strong
                        style={{
                          display: "block",
                          fontSize: "18px",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {formatTime(solve.timeMs)}
                      </strong>

                      <small
                        style={{
                          display: "block",
                          marginTop: "4px",
                          color: "var(--muted)",
                          fontSize: "10px",
                        }}
                      >
                        {new Date(
                          solve.timestamp
                        ).toLocaleString()}
                      </small>
                    </div>
                  </div>

                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`Delete solve ${index + 1}`}
                    onClick={() => deleteSolve(solve.id)}
                    style={{
                      flexShrink: 0,
                      color: "#ff9066",
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <footer className="app-footer">
        <span>❄ ARCTIME</span>
        <span>VERSION 0.2.0</span>
      </footer>
    </main>
  );
}

export default App;
    
