import React, { useEffect, useState, useRef } from "react";
import { CELL, GameManager } from "./gameClasses";
import "animate.css";
import "aos/dist/aos.css";
import AOS from "aos";

export default function TangoGame({ size = 6 }) {
  const [gm] = useState(() => new GameManager(size));
  const [tick, setTick] = useState(0); // re-render trigger
  const [time, setTime] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const timerRef = useRef(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    AOS.init({ duration: 450, once: true });
  }, []);

  useEffect(() => {
    if (timerRunning) {
      timerRef.current = setInterval(() => {
        setTime((t) => t + 1);
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [timerRunning]);

  const formatTime = (t) => {
    const mm = String(Math.floor(t / 60)).padStart(2, "0");
    const ss = String(t % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  };

  const cycleState = (current) => {
    if (current === CELL.EMPTY) return CELL.SUN;
    if (current === CELL.SUN) return CELL.MOON;
    return CELL.EMPTY;
  };

  const handleClick = (r, c) => {
    const cell = gm.grid.getCell(r, c);
    const newState = cycleState(cell.state);
    const res = gm.makeMove(r, c, newState);

    if (!res.ok) {
      setToast(res.message || "Illegal move");
      setTimeout(() => setToast(null), 2000);
    } else {
      setTick((t) => t + 1); // trigger re-render
    }

    if (!timerRunning) setTimerRunning(true);
  };

  const handleReset = () => {
    gm.reset();
    setTime(0);
    setTimerRunning(false);
    setTick((t) => t + 1);
  };

  return (
    <div className="max-w-3xl mx-auto p-6">
      {/* Top bar */}
      <div className="flex justify-between items-center mb-4">
        <h1 className="flex items-center gap-2 font-bold text-xl text-[#464038]">
          🌍 Tango Puzzle{" "}
          <span className="text-sm font-medium text-[#9b8f86]">
            — fill rows, avoid 3-in-a-row
          </span>
        </h1>
        <div className="flex gap-2">
          <div className="px-3 py-1 rounded-full bg-white shadow text-[#464038]">
            ⏱ {formatTime(time)}
          </div>
          <button
            onClick={() =>
              setToast("Hint: Check rows with many 🌞 or 🌙")
            }
            className="px-3 py-1 rounded-full bg-white shadow text-[#464038]"
          >
            💡 Hint
          </button>
          <button
            onClick={handleReset}
            className="px-3 py-1 rounded-full bg-white shadow text-[#464038]"
          >
            🔁 Reset
          </button>
        </div>
      </div>

      {/* Grid */}
      <div
        className="grid gap-2 p-4 bg-white/80 rounded-xl shadow"
        style={{
          gridTemplateColumns: `repeat(${gm.size}, 64px)`,
          gridTemplateRows: `repeat(${gm.size}, 64px)`,
        }}
        data-aos="fade-up"
      >
        {gm.grid.cells.map((row, r) =>
          row.map((cell, c) => (
            <button
              key={`${r}_${c}`}
              onClick={() => handleClick(r, c)}
              className={`cell flex items-center justify-center rounded-lg shadow-sm text-2xl transition-all ${
                cell.state === CELL.SUN
                  ? "bg-yellow-100 text-yellow-500"
                  : cell.state === CELL.MOON
                  ? "bg-blue-100 text-blue-500"
                  : "bg-white/40 text-[#464038]"
              } animate__animated animate__fadeIn`}
            >
              {cell.state === CELL.SUN
                ? "🌞"
                : cell.state === CELL.MOON
                ? "🌙"
                : ""}
            </button>
          ))
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 px-4 py-2 rounded-md bg-gray-900 text-white shadow animate__animated animate__fadeInUp">
          {toast}
        </div>
      )}
    </div>
  );
}