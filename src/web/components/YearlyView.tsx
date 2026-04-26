import { useMemo } from "react";
import { Habit, HabitLog } from "@/lib/api";

interface Props {
  habits: Habit[];
  logs: HabitLog[];
  year: number;
  onYearChange: (y: number) => void;
}

const MONTHS = [
  "Jan","Feb","Mar","Apr","May","Jun",
  "Jul","Aug","Sep","Oct","Nov","Dec"
];

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

function toDate(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function todayStr() { return new Date().toISOString().split("T")[0]; }

export default function YearlyView({ habits, logs, year, onYearChange }: Props) {
  const today = todayStr();

  const logMap = useMemo(() => {
    const m: Record<string, boolean> = {};
    for (const l of logs) m[`${l.habitId}::${l.date}`] = l.done;
    return m;
  }, [logs]);

  // For each habit: for each month: array of done-booleans per day
  const data = useMemo(() => {
    return habits.map(h => {
      return MONTHS.map((_, mi) => {
        const month = mi + 1;
        const days = daysInMonth(year, month);
        return Array.from({ length: days }, (_, di) => {
          const date = toDate(year, month, di + 1);
          return logMap[`${h.id}::${date}`] ?? false;
        });
      });
    });
  }, [habits, logs, year]);

  // Monthly completion % per habit
  const monthlyPct = useMemo(() => {
    return habits.map((_, hi) => {
      return MONTHS.map((_, mi) => {
        const days = data[hi][mi];
        const done = days.filter(Boolean).length;
        return days.length > 0 ? done / days.length : 0;
      });
    });
  }, [data]);

  // Total year stats per habit
  const yearStats = useMemo(() => {
    return habits.map((_, hi) => {
      let total = 0, done = 0;
      for (let mi = 0; mi < 12; mi++) {
        const days = data[hi][mi];
        total += days.length;
        done += days.filter(Boolean).length;
      }
      return { done, pct: total > 0 ? done / total : 0 };
    });
  }, [data]);

  function cellColor(pct: number) {
    if (pct === 0) return "#111120";
    if (pct < 0.25) return "#1a1a38";
    if (pct < 0.5) return "#2a2a60";
    if (pct < 0.75) return "#4040a0";
    if (pct < 1) return "#5858c0";
    return "#4ade80";
  }

  function dotColor(done: boolean, isToday: boolean) {
    if (done) return "#4ade80";
    if (isToday) return "#6c63ff";
    return "#1e1e38";
  }

  if (habits.length === 0) {
    return (
      <div className="flex items-center justify-center h-full p-20 text-[#444]">
        <div className="text-center">
          <div className="text-4xl mb-3">🗓️</div>
          <p className="text-sm">No habits yet. Add habits from the Monthly view.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen overflow-y-auto p-5">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => onYearChange(year - 1)} className="text-[#555] hover:text-white px-2 py-1 rounded hover:bg-[#1e1e38] text-sm transition-all">◀</button>
        <h1 className="text-2xl font-bold text-white tracking-wide">{year} — Yearly Overview</h1>
        <button onClick={() => onYearChange(year + 1)} className="text-[#555] hover:text-white px-2 py-1 rounded hover:bg-[#1e1e38] text-sm transition-all">▶</button>
      </div>

      {/* Habit year grids */}
      <div className="space-y-8">
        {habits.map((habit, hi) => {
          const { done, pct } = yearStats[hi];
          return (
            <div key={habit.id} className="bg-[#0a0a18] border border-[#1e1e38] rounded-xl p-5">
              {/* Habit header */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-white">{habit.name}</h3>
                  <p className="text-xs text-[#555] mt-0.5">{done} days completed · {Math.round(pct * 100)}% yearly rate</p>
                </div>
                {/* Monthly heatmap legend */}
                <div className="flex items-center gap-1 text-[10px] text-[#555]">
                  <span>0%</span>
                  {[0, 0.3, 0.6, 0.9, 1].map(p => (
                    <div key={p} className="w-3 h-3 rounded-sm" style={{ background: cellColor(p) }} />
                  ))}
                  <span>100%</span>
                </div>
              </div>

              {/* Month grid — month columns, day rows */}
              <div className="overflow-x-auto">
                <div className="flex gap-2" style={{ minWidth: 800 }}>
                  {MONTHS.map((m, mi) => {
                    const days = data[hi][mi];
                    const mPct = monthlyPct[hi][mi];
                    const month = mi + 1;
                    return (
                      <div key={m} className="flex-1 min-w-0">
                        {/* Month label */}
                        <div className="text-center mb-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: mPct > 0.8 ? "#4ade80" : mPct > 0 ? "#9d94ff" : "#444" }}>{m}</span>
                        </div>
                        {/* Monthly completion bar */}
                        <div className="rounded overflow-hidden h-1 mb-2" style={{ background: "#1e1e38" }}>
                          <div className="h-full transition-all" style={{ width: `${mPct * 100}%`, background: mPct >= 1 ? "#4ade80" : "#6c63ff" }} />
                        </div>
                        {/* Day dots */}
                        <div className="grid gap-0.5" style={{ gridTemplateColumns: "repeat(7, 1fr)" }}>
                          {days.map((done, di) => {
                            const date = toDate(year, month, di + 1);
                            const isToday = date === today;
                            return (
                              <div
                                key={di}
                                className="rounded-[2px] aspect-square"
                                style={{ background: dotColor(done, isToday), minWidth: 6, minHeight: 6 }}
                                title={`${date}: ${done ? "✅" : "❌"}`}
                              />
                            );
                          })}
                        </div>
                        {/* % label */}
                        <p className="text-center text-[9px] mt-1" style={{ color: mPct > 0 ? "#6c63ff" : "#333" }}>
                          {mPct > 0 ? `${Math.round(mPct * 100)}%` : "—"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Year progress bar */}
              <div className="mt-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] text-[#555] uppercase tracking-widest">Year Progress</span>
                  <span className="text-[10px] font-bold" style={{ color: pct > 0.7 ? "#4ade80" : "#9d94ff" }}>{Math.round(pct * 100)}%</span>
                </div>
                <div className="rounded-full overflow-hidden h-2 bg-[#1e1e38]">
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct * 100}%`, background: pct >= 0.8 ? "#4ade80" : "linear-gradient(90deg, #6c63ff, #9d94ff)" }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Year summary heatmap (GitHub-style) */}
      <div className="mt-8 bg-[#0a0a18] border border-[#1e1e38] rounded-xl p-5">
        <h3 className="text-sm font-bold text-white mb-4">All Habits — {year} Heatmap</h3>
        <p className="text-xs text-[#555] mb-4">Color = % of habits completed that day</p>
        <div className="overflow-x-auto">
          <div className="flex gap-1.5" style={{ minWidth: 800 }}>
            {MONTHS.map((m, mi) => {
              const month = mi + 1;
              const days = daysInMonth(year, month);
              return (
                <div key={m} className="flex-1 min-w-0">
                  <p className="text-[9px] text-center text-[#444] mb-1 uppercase">{m}</p>
                  <div className="grid gap-0.5" style={{ gridTemplateColumns: "repeat(7, 1fr)" }}>
                    {Array.from({ length: days }, (_, di) => {
                      const date = toDate(year, month, di + 1);
                      const isToday = date === today;
                      const doneCnt = habits.filter(h => logMap[`${h.id}::${date}`]).length;
                      const pct = habits.length > 0 ? doneCnt / habits.length : 0;
                      return (
                        <div
                          key={di}
                          className="rounded-[2px] aspect-square"
                          style={{ background: isToday ? "#6c63ff" : cellColor(pct), minWidth: 7, minHeight: 7 }}
                          title={`${date}: ${doneCnt}/${habits.length} habits`}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
