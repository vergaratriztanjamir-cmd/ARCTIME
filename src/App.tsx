
import { useEffect, useRef, useState } from "react";
import {
  Timer,
  BarChart3,
  History,
  Settings,
  Shuffle,
  Trophy,
  RotateCcw,
} from "lucide-react";

function formatTime(milliseconds: number) {
  const seconds = milliseconds / 1000;
  return seconds.toFixed(2);
}

function App() {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);

  const startedAt = useRef(0);
  const animationFrame = useRef<number | null>(null);

  const startTimer = () => {
    if (running) return;

    startedAt.current = performance.now() - elapsed;
    setRunning(true);
  };

  const stopTimer = () => {
    if (!running) return;

    setElapsed(performance.now() - startedAt.current);
    setRunning(false);
  };

  const resetTimer = () => {
    setRunning(false);
    setElapsed(0);
  };

  useEffect(() => {
    if (!running) return;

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
  }, [running]);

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

      if (running) {
        stopTimer();
      } else {
        startTimer();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [running, elapsed]);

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
          aria-label="Settings"
          type="button"
        >
          <Settings size={21} />
        </button>
      </header>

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
            {running ? "TIMER RUNNING" : "CURRENT TIME"}
          </span>
          <span className="timer-status">
            {running ? "LIVE" : "READY"}
          </span>
        </div>

        <button
          type="button"
          className={`timer-display ${running ? "is-running" : ""}`}
          onClick={running ? stopTimer : startTimer}
          aria-label={running ? "Stop timer" : "Start timer"}
        >
          {formatTime(elapsed)}
        </button>

        <p className="timer-instruction">
          {running
            ? "TAP TO STOP"
            : "TAP TO START · SPACEBAR ON PC"}
        </p>

        <div className="timer-actions">
          <button
            className="secondary-button"
            type="button"
            onClick={resetTimer}
          >
            <RotateCcw size={17} />
            Reset
          </button>

          <button
            className="primary-button"
            type="button"
            onClick={running ? stopTimer : startTimer}
          >
            {running ? "Stop" : "Start"}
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
            <strong>--</strong>
            <small>Average of 5</small>
          </div>

          <div className="stat-card">
            <span>AO12</span>
            <strong>--</strong>
            <small>Average of 12</small>
          </div>

          <div className="stat-card">
            <span>BEST</span>
            <strong>--</strong>
            <small>Personal best</small>
          </div>

          <div className="stat-card">
            <span>SOLVES</span>
            <strong>0</strong>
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

        <div className="empty-history">
          <Trophy size={30} />
          <strong>No solves yet</strong>
          <span>Your completed solves will appear here.</span>
        </div>
      </section>

      <footer className="app-footer">
        <span>❄ ARCTIME</span>
        <span>VERSION 0.1.0</span>
      </footer>
    </main>
  );
}

export default App;
        
