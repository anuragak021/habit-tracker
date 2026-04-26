import { useState, useEffect, useCallback, useRef } from "react";
import { useSession, signOut } from "@/lib/auth-client";
import { api, Habit, HabitLog, Todo } from "@/lib/api";
import { useLocation } from "wouter";
import MonthlyView from "@/components/MonthlyView";
import YearlyView from "@/components/YearlyView";
import TodoView from "@/components/TodoView";

type View = "monthly" | "yearly" | "todos";

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

function todayStr() {
  return new Date().toISOString().split("T")[0];
}

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function HabitTracker() {
  const { data: session, isPending } = useSession();
  const [, navigate] = useLocation();

  const [view, setView] = useState<View>("monthly");
  const [selectedMonth, setSelectedMonth] = useState(currentMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [yearLogs, setYearLogs] = useState<HabitLog[]>([]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [habitsLoading, setHabitsLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(true);

  // Redirect if not authed
  useEffect(() => {
    if (!isPending && !session) navigate("/auth");
  }, [isPending, session]);

  // Load habits
  const loadHabits = useCallback(async () => {
    if (!session) return;
    try {
      const { habits: h } = await api.habits.list(selectedMonth);
      setHabits(h);
    } catch (_) {}
    setHabitsLoading(false);
  }, [session, selectedMonth]);

  // Load month logs
  const loadLogs = useCallback(async () => {
    if (!session) return;
    setLogsLoading(true);
    try {
      const { logs: l } = await api.logs.month(selectedMonth);
      setLogs(l);
    } catch (_) {}
    setLogsLoading(false);
  }, [session, selectedMonth]);

  // Load year logs
  const loadYearLogs = useCallback(async () => {
    if (!session) return;
    try {
      const { logs: l } = await api.logs.year(String(selectedYear));
      setYearLogs(l);
    } catch (_) {}
  }, [session, selectedYear]);

  // Load todos
  const loadTodos = useCallback(async () => {
    if (!session) return;
    try {
      const { todos: t } = await api.todos.list(selectedDate);
      setTodos(t);
    } catch (_) {}
  }, [session, selectedDate]);

  useEffect(() => { if (session) loadHabits(); }, [session, selectedMonth]);
  useEffect(() => { if (session) loadLogs(); }, [session, selectedMonth]);
  useEffect(() => { if (session && view === "yearly") loadYearLogs(); }, [session, selectedYear, view]);
  useEffect(() => { if (session && view === "todos") loadTodos(); }, [session, selectedDate, view]);

  if (isPending) {
    return (
      <div className="min-h-screen bg-[#0d0d1a] flex items-center justify-center">
        <div className="text-[#6c63ff] animate-pulse text-sm">Loading…</div>
      </div>
    );
  }
  if (!session) return null;

  const parsedMonth = { year: parseInt(selectedMonth.split("-")[0]), month: parseInt(selectedMonth.split("-")[1]) };

  function prevMonth() {
    const d = new Date(parsedMonth.year, parsedMonth.month - 2);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  function nextMonth() {
    const d = new Date(parsedMonth.year, parsedMonth.month);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

  const monthLabel = `${MONTHS[parsedMonth.month - 1]} ${parsedMonth.year}`;

  return (
    <div className="min-h-screen bg-[#0d0d1a] text-[#e0e0e0] flex">
      {/* ── Sidebar ── */}
      <aside
        className="flex flex-col border-r border-[#1e1e38] bg-[#0a0a18] transition-all duration-300 shrink-0"
        style={{ width: sidebarOpen ? 220 : 56 }}
      >
        {/* Toggle */}
        <div className="flex items-center justify-between px-3 py-4 border-b border-[#1e1e38]">
          {sidebarOpen && <span className="text-sm font-bold text-[#9d94ff]">📅 Habits</span>}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-[#555] hover:text-[#9d94ff] transition-colors ml-auto"
            title={sidebarOpen ? "Collapse" : "Expand"}
          >
            {sidebarOpen ? "◀" : "▶"}
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 py-3 px-2 space-y-1">
          {([
            { v: "monthly" as View, icon: "📊", label: "Monthly" },
            { v: "yearly" as View, icon: "🗓️", label: "Yearly" },
            { v: "todos" as View, icon: "✅", label: "To-Do" },
          ] as const).map(({ v, icon, label }) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className="w-full flex items-center gap-3 px-2 py-2.5 rounded-lg text-sm transition-all"
              style={{
                background: view === v ? "#1e1e38" : "transparent",
                color: view === v ? "#9d94ff" : "#666",
                fontWeight: view === v ? 600 : 400,
              }}
              title={!sidebarOpen ? label : undefined}
            >
              <span className="text-base shrink-0">{icon}</span>
              {sidebarOpen && <span>{label}</span>}
            </button>
          ))}
        </nav>

        {/* Month nav (only in monthly view) */}
        {view === "monthly" && sidebarOpen && (
          <div className="px-3 pb-3 border-t border-[#1e1e38] pt-3">
            <p className="text-[10px] text-[#444] uppercase tracking-widest mb-2">Month</p>
            <div className="flex items-center gap-1">
              <button onClick={prevMonth} className="text-[#555] hover:text-white text-xs px-1.5 py-1 rounded hover:bg-[#1e1e38]">◀</button>
              <span className="flex-1 text-center text-[11px] text-[#aaa]">{monthLabel}</span>
              <button onClick={nextMonth} className="text-[#555] hover:text-white text-xs px-1.5 py-1 rounded hover:bg-[#1e1e38]">▶</button>
            </div>

            {/* Quick month list */}
            <div className="mt-2 space-y-0.5 max-h-48 overflow-y-auto">
              {MONTHS.map((m, i) => {
                const val = `${parsedMonth.year}-${String(i + 1).padStart(2, "0")}`;
                return (
                  <button
                    key={m}
                    onClick={() => setSelectedMonth(val)}
                    className="w-full text-left text-[11px] px-2 py-1 rounded transition-all"
                    style={{
                      color: selectedMonth === val ? "#9d94ff" : "#555",
                      background: selectedMonth === val ? "#1e1e38" : "transparent",
                    }}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Year nav (only in yearly view) */}
        {view === "yearly" && sidebarOpen && (
          <div className="px-3 pb-3 border-t border-[#1e1e38] pt-3">
            <p className="text-[10px] text-[#444] uppercase tracking-widest mb-2">Year</p>
            <div className="flex items-center gap-1">
              <button onClick={() => setSelectedYear(y => y - 1)} className="text-[#555] hover:text-white text-xs px-1.5 py-1 rounded hover:bg-[#1e1e38]">◀</button>
              <span className="flex-1 text-center text-[11px] text-[#aaa]">{selectedYear}</span>
              <button onClick={() => setSelectedYear(y => y + 1)} className="text-[#555] hover:text-white text-xs px-1.5 py-1 rounded hover:bg-[#1e1e38]">▶</button>
            </div>
          </div>
        )}

        {/* User section */}
        <div className="border-t border-[#1e1e38] px-3 py-3">
          {sidebarOpen ? (
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-[#6c63ff] flex items-center justify-center text-xs text-white font-bold shrink-0">
                {session.user.name?.[0]?.toUpperCase() ?? "?"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-white font-medium truncate">{session.user.name}</p>
                <p className="text-[10px] text-[#555] truncate">{session.user.email}</p>
              </div>
              <button onClick={() => signOut({ fetchOptions: { onSuccess: () => { window.location.href = "/auth"; } } })} className="text-[#555] hover:text-red-400 text-xs" title="Sign out">
                ⏻
              </button>
            </div>
          ) : (
            <button onClick={() => signOut({ fetchOptions: { onSuccess: () => { window.location.href = "/auth"; } } })} className="w-full flex items-center justify-center text-[#555] hover:text-red-400 py-1" title="Sign out">
              ⏻
            </button>
          )}
        </div>
      </aside>

      {/* ── Main content ── */}
      <main className="flex-1 min-w-0 overflow-hidden">
        {view === "monthly" && (
          <MonthlyView
            habits={habits}
            logs={logs}
            month={selectedMonth}
            monthLabel={monthLabel}
            loading={habitsLoading || logsLoading}
            onHabitsChange={loadHabits}
            onLogToggle={async (habitId, date, done) => {
              // Optimistic update
              setLogs(prev => {
                const existing = prev.find(l => l.habitId === habitId && l.date === date);
                if (existing) {
                  return prev.map(l => l.habitId === habitId && l.date === date ? { ...l, done } : l);
                }
                return [...prev, { id: "tmp", userId: "", habitId, date, done }];
              });
              await api.logs.toggle(habitId, date, done);
            }}
            onPrevMonth={prevMonth}
            onNextMonth={nextMonth}
          />
        )}
        {view === "yearly" && (
          <YearlyView
            habits={habits}
            logs={yearLogs}
            year={selectedYear}
            onYearChange={setSelectedYear}
          />
        )}
        {view === "todos" && (
          <TodoView
            todos={todos}
            date={selectedDate}
            onDateChange={(d) => setSelectedDate(d)}
            onTodosChange={loadTodos}
          />
        )}
      </main>
    </div>
  );
}
