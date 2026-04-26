import { useState, useRef, useCallback, useMemo } from "react";
import { Habit, HabitLog, api } from "@/lib/api";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface Props {
  habits: Habit[];
  logs: HabitLog[];
  month: string;      // "2026-03"
  monthLabel: string; // "March 2026"
  loading: boolean;
  onHabitsChange: () => void;
  onLogToggle: (habitId: string, date: string, done: boolean) => Promise<void>;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

function dayOfWeek(year: number, month: number, day: number) {
  return new Date(year, month - 1, day).getDay();
}

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDate(month: string, day: number) {
  return `${month}-${String(day).padStart(2, "0")}`;
}

function todayStr() { return new Date().toISOString().split("T")[0]; }

export default function MonthlyView({ habits, logs, month, monthLabel, loading, onHabitsChange, onLogToggle, onPrevMonth, onNextMonth }: Props) {
  const [year, mo] = month.split("-").map(Number);
  const totalDays = daysInMonth(year, mo);
  const today = todayStr();
  const pending = useRef<Set<string>>(new Set());

  // ── Habit editing state ──────────────────────────────────────────────────
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [addingHabit, setAddingHabit] = useState(false);
  const [newHabitName, setNewHabitName] = useState("");
  const [targetType, setTargetType] = useState<"all" | "current" | "custom">("all");
  const [selectedMonths, setSelectedMonths] = useState<string[]>([month]);
  const [savingHabit, setSavingHabit] = useState(false);

  const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const allYearMonths = useMemo(() => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`), [year]);

  // ── Log lookup ───────────────────────────────────────────────────────────
  const logMap = useMemo(() => {
    const m: Record<string, boolean> = {};
    for (const l of logs) m[`${l.habitId}::${l.date}`] = l.done;
    return m;
  }, [logs]);

  function isDone(habitId: string, day: number) {
    return logMap[`${habitId}::${toDate(month, day)}`] ?? false;
  }

  // ── Toggle ───────────────────────────────────────────────────────────────
  async function toggle(habitId: string, day: number) {
    const key = `${habitId}-${day}`;
    if (pending.current.has(key)) return;
    pending.current.add(key);
    const date = toDate(month, day);
    const current = isDone(habitId, day);
    try {
      await onLogToggle(habitId, date, !current);
    } finally {
      pending.current.delete(key);
    }
  }

  // ── Habit CRUD ───────────────────────────────────────────────────────────
  async function startEdit(h: Habit) {
    setEditingId(h.id);
    setEditValue(h.name);
  }

  async function saveEdit(id: string) {
    if (!editValue.trim()) { cancelEdit(); return; }
    setSavingHabit(true);
    try {
      await api.habits.update(id, { name: editValue.trim() });
      onHabitsChange();
    } finally {
      setSavingHabit(false);
      setEditingId(null);
    }
  }

  function cancelEdit() {
    setEditingId(null);
    setEditValue("");
  }

  async function deleteHabit(id: string) {
    if (!confirm("Delete this habit and all its logs?")) return;
    await api.habits.delete(id);
    onHabitsChange();
  }

  async function addHabit() {
    if (!newHabitName.trim()) return;
    setSavingHabit(true);
    try {
      const target = targetType === "all" ? undefined : (targetType === "current" ? [month] : selectedMonths);
      await api.habits.create(newHabitName.trim(), undefined, target);
      setNewHabitName("");
      setAddingHabit(false);
      setTargetType("all");
      onHabitsChange();
    } finally {
      setSavingHabit(false);
    }
  }

  // ── Stats ────────────────────────────────────────────────────────────────
  const dailyStats = useMemo(() =>
    Array.from({ length: totalDays }, (_, i) => {
      const day = i + 1;
      const done = habits.filter(h => isDone(h.id, day)).length;
      return { day, done, pct: habits.length > 0 ? done / habits.length : 0 };
    }), [logs, habits, totalDays]);

  const habitStats = useMemo(() =>
    habits.map(h => {
      const done = Array.from({ length: totalDays }, (_, i) => isDone(h.id, i + 1)).filter(Boolean).length;
      return { done, pct: totalDays > 0 ? done / totalDays : 0 };
    }), [logs, habits, totalDays]);

  const totalChecks = habitStats.reduce((s, h) => s + h.done, 0);

  // Weekly groups
  const weeks: { label: string; days: number[] }[] = [];
  for (let d = 1; d <= totalDays; d += 7) {
    weeks.push({ label: `Wk${weeks.length + 1}`, days: Array.from({ length: Math.min(7, totalDays - d + 1) }, (_, i) => d + i) });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full p-20">
        <div className="text-[#6c63ff] animate-pulse text-sm">Loading…</div>
      </div>
    );
  }

  return (
    <div className="h-screen overflow-y-auto p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-5 gap-4">
        <div className="flex items-center gap-3">
          <button onClick={onPrevMonth} className="text-[#555] hover:text-white px-2 py-1 rounded hover:bg-[#1e1e38] text-sm transition-all">◀</button>
          <h1 className="text-2xl font-bold text-white tracking-wide">{monthLabel}</h1>
          <button onClick={onNextMonth} className="text-[#555] hover:text-white px-2 py-1 rounded hover:bg-[#1e1e38] text-sm transition-all">▶</button>
        </div>
        <div className="flex items-center gap-2">
          {/* Add habit button */}
          <button
            onClick={() => setAddingHabit(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#1e1e38] text-[#9d94ff] border border-[#2a2a5a] hover:bg-[#252550] transition-all"
          >
            + Add Habit
          </button>
        </div>
      </div>

      {/* Progress Chart */}
      <div className="bg-[#0a0a18] border border-[#1e1e38] rounded-xl p-6 mb-5">
        <div className="text-[10px] font-bold text-[#555] uppercase tracking-[0.2em] mb-4">
          Daily Progress — {monthLabel}
        </div>
        <div className="h-[180px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dailyStats} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorPct" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4ade80" stopOpacity={0.1}/>
                  <stop offset="95%" stopColor="#4ade80" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e1e38" vertical={true} horizontal={true} />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#555', fontSize: 11 }}
                interval={0}
                padding={{ left: 10, right: 10 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#555', fontSize: 11 }}
                domain={[0, 1]}
                ticks={[0, 0.25, 0.5, 0.75, 1]}
                tickFormatter={(val) => `${val * 100}%`}
              />
              <Tooltip
                cursor={{ stroke: '#2a2a5a', strokeWidth: 1 }}
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    const monthName = monthLabel.split(" ")[0].substring(0, 3);
                    return (
                      <div className="bg-[#0a0a1e] border border-[#1e1e38] rounded-xl p-3 shadow-2xl min-w-[120px]">
                        <p className="text-[#6c63ff] font-bold text-sm mb-1">{monthName} {label}</p>
                        <p className="text-[#4ade80] text-xs font-medium">Done {data.done}/{habits.length} , progress {Math.round(data.pct * 100)}%</p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Area
                type="monotone"
                dataKey="pct"
                stroke="#4ade80"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorPct)"
                animationDuration={500}
                dot={{ r: 3, fill: '#4ade80', strokeWidth: 2, stroke: '#0a0a18' }}
                activeDot={{ r: 5, fill: '#fff', strokeWidth: 2, stroke: '#4ade80' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {[
          { label: "Total Checks", value: totalChecks, color: "#6c63ff" },
          { label: "Habits", value: habits.length, color: "#9d94ff" },
          { label: "Best Day", value: (() => { const b = dailyStats.reduce((m, d) => d.done > m.done ? d : m, dailyStats[0]); return b?.done > 0 ? `${b.day}` : "—"; })(), color: "#4ade80" },
          { label: "Today", value: (() => { const td = today.startsWith(month) ? parseInt(today.split("-")[2]) : null; return td ? `${dailyStats[td-1]?.done ?? 0}/${habits.length}` : "—"; })(), color: "#f59e0b" },
        ].map(s => (
          <div key={s.label} className="bg-[#0a0a18] border border-[#1e1e38] rounded-xl p-4 text-center">
            <p className="text-[10px] text-[#555] uppercase tracking-widest mb-1">{s.label}</p>
            <p className="text-xl font-bold" style={{ color: s.color }}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Add habit form */}
      {addingHabit && (
        <div className="bg-[#0f0f1e] border border-[#2a2a5a] rounded-xl p-6 mb-5 shadow-2xl">
          <div className="flex items-center gap-3 mb-4">
            <input
              autoFocus
              type="text"
              value={newHabitName}
              onChange={e => setNewHabitName(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") addHabit(); if (e.key === "Escape") { setAddingHabit(false); setNewHabitName(""); }}}
              placeholder="New habit name…"
              className="flex-1 bg-[#0a0a18] border border-[#2a2a4a] rounded-lg px-4 py-2.5 text-sm text-white placeholder-[#444] outline-none focus:border-[#6c63ff]"
            />
            <button onClick={addHabit} disabled={savingHabit} className="px-5 py-2.5 text-sm font-bold text-white bg-[#6c63ff] rounded-lg hover:bg-[#5a52dd] disabled:opacity-50 transition-all">
              {savingHabit ? "…" : "Add Habit"}
            </button>
            <button onClick={() => { setAddingHabit(false); setNewHabitName(""); }} className="text-[#555] hover:text-white text-lg px-1">✕</button>
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-[10px] text-[#555] uppercase tracking-widest mb-2 font-bold">Apply To</p>
              <div className="flex gap-2">
                {[
                  { id: "all", label: "All Months (Global)" },
                  { id: "current", label: `Current Month (${monthLabel})` },
                  { id: "custom", label: "Select Months" },
                ].map(opt => (
                  <button
                    key={opt.id}
                    onClick={() => setTargetType(opt.id as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                      targetType === opt.id 
                        ? "bg-[#6c63ff10] border-[#6c63ff] text-[#9d94ff]" 
                        : "bg-[#0a0a18] border-[#1e1e38] text-[#555] hover:border-[#2a2a5a]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {targetType === "custom" && (
              <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                <p className="text-[10px] text-[#555] uppercase tracking-widest mb-2 font-bold">Select Months for {year}</p>
                <div className="grid grid-cols-6 md:grid-cols-12 gap-1.5">
                  {allYearMonths.map((m, i) => {
                    const isSelected = selectedMonths.includes(m);
                    return (
                      <button
                        key={m}
                        onClick={() => setSelectedMonths(prev => isSelected ? prev.filter(x => x !== m) : [...prev, m])}
                        className={`py-1.5 rounded-md text-[10px] font-bold border transition-all ${
                          isSelected
                            ? "bg-[#4ade8010] border-[#4ade80] text-[#4ade80]"
                            : "bg-[#0a0a18] border-[#1e1e38] text-[#444] hover:border-[#2a2a5a]"
                        }`}
                      >
                        {MONTH_NAMES[i]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Empty state */}
      {!loading && habits.length === 0 && !addingHabit && (
        <div className="text-center py-16 text-[#444]">
          <div className="text-4xl mb-3">📋</div>
          <p className="text-sm mb-4">No habits yet. Add your first habit to get started.</p>
          <button
            onClick={() => setAddingHabit(true)}
            className="px-4 py-2 text-sm font-bold text-white bg-[#6c63ff] rounded-xl hover:bg-[#5a52dd] transition-all"
          >
            + Add First Habit
          </button>
        </div>
      )}

      {/* Tracker table */}
      {habits.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-[#1e1e38]">
          <table className="border-collapse" style={{ minWidth: Math.max(900, habits.length > 0 ? 200 + totalDays * 33 : 900) }}>
            <thead>
              {/* Week headers */}
              <tr className="bg-[#131326]">
                <th className="sticky left-0 z-10 bg-[#131326] text-left px-4 py-2 text-xs text-[#555] uppercase tracking-widest font-semibold border-b border-r border-[#1e1e38]" style={{ minWidth: 200 }}>
                  Habits
                </th>
                {weeks.map((w, wi) => (
                  <th key={w.label} colSpan={w.days.length}
                    className="text-center py-2 text-[11px] font-bold uppercase tracking-widest border-b border-[#1e1e38]"
                    style={{ color: "#9d94ff", borderLeft: wi > 0 ? "2px solid #2a2a4a" : undefined, background: "#131326" }}>
                    {w.label}
                  </th>
                ))}
                <th colSpan={3} className="text-center py-2 text-[11px] font-bold uppercase tracking-widest border-b border-l-2 border-[#1e1e38] text-[#4ade80] bg-[#0d1a12]" style={{ borderLeftColor: "#2a4a30" }}>
                  Analysis
                </th>
              </tr>

              {/* DOW row */}
              <tr className="bg-[#0f0f1e]">
                <th className="sticky left-0 z-10 bg-[#0f0f1e] border-b border-r border-[#1e1e38]" />
                {Array.from({ length: totalDays }, (_, i) => {
                  const d = i + 1;
                  const dow = DOW[dayOfWeek(year, mo, d)];
                  const isWeekStart = d === 1 || dayOfWeek(year, mo, d) === 0;
                  const weekIdx = weeks.findIndex(w => w.days[0] === d);
                  return (
                    <th key={d} className="text-[10px] text-center py-1 border-b border-[#1e1e38]"
                      style={{ color: dow === "Sun" || dow === "Sat" ? "#6c63ff" : "#666", borderLeft: weekIdx > 0 ? "2px solid #2a2a4a" : undefined, minWidth: 33 }}>
                      {dow}
                    </th>
                  );
                })}
                {["Goal", "Done", "Prog"].map((l, i) => (
                  <th key={l} className="text-[10px] text-[#4ade80] text-center py-1 border-b border-[#1e1e38] px-2"
                    style={{ background: "#0d1a12", borderLeftWidth: i === 0 ? 2 : 1, borderLeftColor: i === 0 ? "#2a4a30" : "#1e1e38" }}>{l}</th>
                ))}
              </tr>

              {/* Date numbers row */}
              <tr className="bg-[#0a0a18]">
                <th className="sticky left-0 z-10 bg-[#0a0a18] text-left px-4 text-[11px] text-[#9d94ff] font-bold border-b border-r border-[#1e1e38] py-2">Date</th>
                {Array.from({ length: totalDays }, (_, i) => {
                  const d = i + 1;
                  const dateStr = toDate(month, d);
                  const isToday = dateStr === today;
                  const stat = dailyStats[i];
                  const weekIdx = weeks.findIndex(w => w.days[0] === d);
                  const col = stat.pct === 1 ? "#4ade80" : stat.pct > 0 ? "#facc15" : isToday ? "#fff" : "#555";
                  return (
                    <th key={d} className="text-[11px] text-center py-2 border-b border-[#1e1e38] font-bold"
                      style={{ color: col, borderLeft: weekIdx > 0 ? "2px solid #2a2a4a" : undefined, background: isToday ? "#1a1a38" : undefined }}>
                      {d}
                    </th>
                  );
                })}
                {[0, 1, 2].map(i => (
                  <th key={i} className="border-b border-[#1e1e38]" style={{ background: "#0d1a12", borderLeftWidth: i === 0 ? 2 : 1, borderLeftColor: i === 0 ? "#2a4a30" : "#1e1e38" }} />
                ))}
              </tr>
            </thead>

            <tbody>
              {habits.map((habit, hi) => {
                const { done: actual, pct } = habitStats[hi];
                return (
                  <tr key={habit.id} className="group hover:bg-[#ffffff04] transition-colors">
                    {/* Habit name cell */}
                    <td className="sticky left-0 z-10 bg-[#0d0d1a] group-hover:bg-[#111122] border-b border-r border-[#1e1e38] px-3" style={{ minWidth: 200 }}>
                      {editingId === habit.id ? (
                        <div className="flex items-center gap-1 py-1">
                          <input
                            autoFocus
                            type="text"
                            value={editValue}
                            onChange={e => setEditValue(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") saveEdit(habit.id); if (e.key === "Escape") cancelEdit(); }}
                            className="flex-1 bg-[#0a0a18] border border-[#6c63ff] rounded px-2 py-1 text-xs text-white outline-none"
                            style={{ minWidth: 0 }}
                          />
                          <button onClick={() => saveEdit(habit.id)} disabled={savingHabit} className="text-[#4ade80] text-xs px-1 hover:text-green-300">✓</button>
                          <button onClick={cancelEdit} className="text-[#555] text-xs px-1 hover:text-white">✕</button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 h-10">
                          <span className="text-[12px] font-medium text-[#c8c8e0] flex-1 truncate">{habit.name}</span>
                          <button onClick={() => startEdit(habit)} className="opacity-0 group-hover:opacity-100 text-[#555] hover:text-[#9d94ff] text-xs transition-all" title="Edit">✏️</button>
                          <button onClick={() => deleteHabit(habit.id)} className="opacity-0 group-hover:opacity-100 text-[#555] hover:text-red-400 text-xs transition-all" title="Delete">🗑</button>
                        </div>
                      )}
                    </td>

                    {/* Day cells */}
                    {Array.from({ length: totalDays }, (_, i) => {
                      const d = i + 1;
                      const date = toDate(month, d);
                      const done = isDone(habit.id, d);
                      const isToday = date === today;
                      const weekIdx = weeks.findIndex(w => w.days[0] === d);
                      return (
                        <td key={d}
                          onClick={() => toggle(habit.id, d)}
                          className="border-b border-[#1e1e38] cursor-pointer transition-colors"
                          style={{
                            background: done ? "#0d2018" : isToday ? "#14142a" : "#0a0a18",
                            borderLeft: weekIdx > 0 ? "2px solid #2a2a4a" : undefined,
                            height: 40, width: 33,
                          }}
                          title={`${habit.name} — ${date}`}
                        >
                          <div className="flex items-center justify-center h-full">
                            <div className="w-4 h-4 rounded-[3px] border flex items-center justify-center transition-all"
                              style={{ background: done ? "#4ade80" : "transparent", borderColor: done ? "#4ade80" : "#333" }}>
                              {done && (
                                <svg viewBox="0 0 10 10" className="w-2.5 h-2.5">
                                  <polyline points="1.5,5 4,7.5 8.5,2" stroke="#0a1a0a" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              )}
                            </div>
                          </div>
                        </td>
                      );
                    })}

                    {/* Analysis cols */}
                    <td className="border-b border-l-2 border-[#1e1e38] text-center text-[12px] font-semibold text-[#4ade80] px-3" style={{ background: "#0d1a12", borderLeftColor: "#2a4a30" }}>{totalDays}</td>
                    <td className="border-b border-l border-[#1e1e38] text-center text-[12px] font-bold px-3" style={{ background: "#0d1a12", color: pct >= 1 ? "#4ade80" : pct > 0 ? "#facc15" : "#555" }}>{actual}</td>
                    <td className="border-b border-l border-[#1e1e38] px-2" style={{ background: "#0d1a12", minWidth: 80 }}>
                      <div className="bg-[#1a2e1a] rounded-full h-2 overflow-hidden mb-0.5">
                        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct * 100}%`, background: "#4ade80" }} />
                      </div>
                      <p className="text-[10px] text-center" style={{ color: pct > 0 ? "#4ade80" : "#444" }}>{Math.round(pct * 100)}%</p>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Footer */}
            <tfoot>
              <tr className="bg-[#0a0a1e]">
                <td className="sticky left-0 z-10 bg-[#0a0a1e] px-4 py-1.5 text-[11px] font-semibold text-[#6c63ff] border-t-2 border-r border-[#2a2a4a]">📈 Done</td>
                {dailyStats.map(({ day, done, pct }) => {
                  const weekIdx = weeks.findIndex(w => w.days[0] === day);
                  return (
                    <td key={day} className="text-center text-[10px] border-t-2 border-[#2a2a4a]"
                      style={{ color: done === 0 ? "#333" : pct === 1 ? "#4ade80" : "#6c63ff", borderLeft: weekIdx > 0 ? "2px solid #2a2a4a" : undefined }}>
                      {done > 0 ? done : "·"}
                    </td>
                  );
                })}
                <td colSpan={3} className="border-t-2 border-l-2 border-[#2a4a30]" style={{ background: "#0d1a12" }} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
