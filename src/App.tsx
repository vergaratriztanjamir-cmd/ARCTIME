
import { useEffect, useRef, useState } from "react";
import { randomScrambleForEvent } from "cubing/scramble";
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
  Copy,
  Check,
} from "lucide-react";

type TimerPhase = "idle" | "holding" | "ready" | "running";

type Solve = {
  id: string;
  timeMs: number;
  timestamp: number;
};

const SOLVES_KEY = "arctime-solves";
const SCRAMBLE_HISTORY_KEY = "arctime-scramble-history";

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
      (item): item is Solve =>
        typeof item === "object" &&
        item !== null &&
        typeof item.id === "string" &&
        typeof item.timeMs === "number" &&
        Number.isFinite(item.timeMs) &&
        item.timeMs > 0 &&
        typeof item.timestamp === "number"
    );
  } catch {
    return [];
  }
}

function readScrambleHistory(): string[] {
  try {
    const saved = localStorage.getItem(SCRAMBLE_HISTORY_KEY);
    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item): item is string => typeof item === "string"
    ).slice(0, 50);
  } catch {
    return [];
  }
}

function calculateAverage(solves: Solve[], count: number) {
  if (solves.length < count) return null;

  const recent = solves.slice(0, count);
  const times = recent.map((solve) => solve.timeMs).sort((a, b) => a - b);
  const middle = times.slice(1, -1);

  return middle.reduce((sum, time) => sum + time, 0) / middle.length;
}

function App() {
  const [elapsed, setElapsed] = useState(0);
  const [phase, setPhaseState] = useState<TimerPhase>("idle");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [solves, setSolves] = useState<Solve[]>(readSolves);

  const [buttonWidth, setButtonWidth] = useState(() =>
    readSetting("arctime-button-width", 100)
  );

  const [buttonHeight, setButtonHeight] = useState(() =>
    readSetting("arctime-button-height", 100)
  );

  const [scramble, setScramble] = useState("");
  const [scrambleHistory, setScrambleHistory] = useState<string[]>(
    readScrambleHistory
  );
  const [scrambleLoading, setScrambleLoading] = useState(false);
  const [scrambleError, setScrambleError] = useState("");
  const [copied, setCopied] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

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

  // SCRAMBLE ENGINE

  const generateScramble = async () => {
    if (scrambleLoading) return;

    setScrambleLoading(true);
    setScrambleError("");
    setCopied(false);

    try {
      const result = await randomScrambleForEvent("333");
      const newScramble = result.toString();

      setScramble(newScramble);

      setScrambleHistory((current) => [
        newScramble,
        ...current.filter((item) => item !== newScramble),
      ].slice(0, 50));
    } catch (error) {
      console.error("Scramble generation failed:", error);
      setScrambleError("Couldn't generate a scramble. Please try again.");
    } finally {
      setScrambleLoading(false);
    }
  };

  const copyScramble = async () => {
    if (!scramble) return;

    try {
      await navigator.clipboard.writeText(scramble);
      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      setScrambleError("Clipboard access failed. Please copy the text manually.");
    }
  };

  const loadOldScramble = (oldScramble: string) => {
    setScramble(oldScramble);
    setHistoryOpen(false);
    setCopied(false);
  };

  const clearScrambleHistory = () => {
    if (scrambleHistory.length === 0) return;

    if (window.confirm("Clear all scramble history?")) {
      setScrambleHistory([]);
    }
  };

  useEffect(() => {
    void generateScramble();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        SCRAMBLE_HISTORY_KEY,
        JSON.stringify(scrambleHistory)
      );
    } catch {
      console.error("Could not save scramble history.");
    }
  }, [scrambleHistory]);

  // TIMER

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
        id: `${timestamp}-${Math.random().toString(36).slice(2)}`,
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

    if (window.confirm("Delete all recorded solves? This cannot be undone.")) {
      setSolves([]);
    }
  };

  // TIMER ANIMATION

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

  // KEYBOARD CONTROLS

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

  // LOCAL STORAGE

  useEffect(() => {
    try {
      localStorage.setItem(SOLVES_KEY, JSON.stringify(solves));
    } catch {
      console.error("ARCTIME could not save solves.");
    }
  }, [solves]);

  useEffect(() => {
    try {
      localStorage.setItem("arctime-button-width", String(buttonWidth));
      localStorage.setItem("arctime-button-height", String(buttonHeight));
    } catch {
      console.error("ARCTIME could not save timer settings.");
    }
  }, [buttonWidth, buttonHeight]);

  // STATISTICS

  const bestTime =
    solves.length > 0
      ? Math.min(...solves.map((solve) => solve.timeMs))
      : null;

  const ao5 = calculateAverage(solves, 5);
  const ao12 = calculateAverage(solves, 12);

  const buttonLabel = {
    idle: "HOLD TO START",
    holding: "KEEP HOLDING...",
    ready: "RELEASE TO START",
    running: "TAP TO STOP",
  }[phase];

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

        <div className={`timer-display ${phase === "running" ? "is-running" : ""}`}>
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
              event.currentTarget.setPointerCapture(event.pointerId);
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

      {/* SCRAMBLE ENGINE */}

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
            onClick={generateScramble}
            disabled={scrambleLoading}
          >
            <Shuffle size={19} />
          </button>
        </div>

        <div className="scramble-display">
          {scrambleLoading ? (
            <p className="scramble-text">Generating scramble...</p>
          ) : scramble ? (
            <p className="scramble-text">{scramble}</p>
          ) : (
            <p className="scramble-text">Preparing your first scramble...</p>
          )}
        </div>

        {scrambleError && (
          <p className="scramble-error">{scrambleError}</p>
        )}

        <div className="scramble-controls">
          <button
            className="secondary-button"
            type="button"
            onClick={copyScramble}
            disabled={!scramble || scrambleLoading}
          >
            {copied ? <Check size={17} /> : <Copy size={17} />}
            {copied ? "Copied!" : "Copy scramble"}
          </button>

          <button
            className="secondary-button"
            type="button"
            onClick={generateScramble}
            disabled={scrambleLoading}
          >
            <Shuffle size={17} />
            {scrambleLoading ? "Generating..." : "New scramble"}
          </button>
        </div>

        <div className="scramble-footer">
          <span>RANDOM-STATE 3×3</span>
          <span>{scramble ? "READY" : "LOADING"}</span>
        </div>

        <div className="scramble-history-toggle">
          <button
            className="secondary-button"
            type="button"
            onClick={() => setHistoryOpen(!historyOpen)}
          >
            <History size={17} />
            {historyOpen ? "Hide history" : `Scramble history (${scrambleHistory.length})`}
          </button>
        </div>

        {historyOpen && (
          <div className="scramble-history-list">
            <div className="history-heading">
              <strong>Previous scrambles</strong>

              <button
                className="icon-button"
                type="button"
                aria-label="Clear scramble history"
                onClick={clearScrambleHistory}
              >
                <Trash2 size={17} />
              </button>
            </div>

            {scrambleHistory.length === 0 ? (
              <p>No previous scrambles yet.</p>
            ) : (
              scrambleHistory.map((item, index) => (
                <button
                  className="old-scramble"
                  type="button"
                  key={`${item}-${index}`}
                  onClick={() => loadOldScramble(item)}
                >
                  <span>#{scrambleHistory.length - index}</span>
                  <span>{item}</span>
                </button>
              ))
            )}
          </div>
        )}
      </section>

      {/* STATISTICS */}

      <section className="stats-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">YOUR PERFORMANCE</span>
            <h3>Statistics</h3>
          </div>
          <BarChart3 size={21} />
        </div>

        <div className="stats-grid">
          {[
            {
              label: "AO5",
              value: ao5 === null ? "--" : formatTime(ao5),
              description: "Average of 5",
            },
            {
              label: "AO12",
              value: ao12 === null ? "--" : formatTime(ao12),
              description: "Average of 12",
            },
            {
              label: "BEST",
              value: bestTime === null ? "--" : formatTime(bestTime),
              description: "Personal best",
            },
            {
              label: "SOLVES",
              value: String(solves.length),
              description: "Total recorded",
            },
          ].map((item) => (
            <div className="stat-card" key={item.label}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              <small>{item.description}</small>
            </div>
          ))}
        </div>
      </section>

      {/* SOLVE HISTORY */}

      <section className="history-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">SESSION</span>
            <h3>Recent solves</h3>
          </div>

          <div className="history-actions">
            <History size={21} />

            {solves.length > 0 && (
              <button
                className="icon-button"
                type="button"
                aria-label="Clear all solves"
                onClick={clearSession}
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>
        </div>

        {solves.length === 0 ? (
          <div className="empty-history">
            <Trophy size={30} />
            <strong>No solves yet</strong>
            <span>Your completed solves will appear here.</span>
          </div>
        ) : (
          <div className="solve-list">
            {solves.map((solve, index) => (
              <div className="solve-row" key={solve.id}>
                <div className="solve-number">
                  <span>#{solves.length - index}</span>
                  <small>
                    {new Date(solve.timestamp).toLocaleDateString()}
                  </small>
                </div>

                <strong className="solve-time">
                  {formatTime(solve.timeMs)}
                </strong>

                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Delete solve ${solves.length - index}`}
                  onClick={() => deleteSolve(solve.id)}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <footer className="app-footer">
        <span>❄ ARCTIME</span>
        <span>VERSION 0.3.0</span>
      </footer>
    </main>
  );
}

export default App;
  
