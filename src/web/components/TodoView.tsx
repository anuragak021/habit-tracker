import { useState, useRef, useEffect } from "react";
import { Todo, api } from "@/lib/api";

interface Props {
  todos: Todo[];
  date: string;
  onDateChange: (d: string) => void;
  onTodosChange: () => void;
}

function todayStr() { return new Date().toISOString().split("T")[0]; }

function formatDate(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  const date = new Date(y, m - 1, day);
  return date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

function prevDate(d: string) {
  const date = new Date(d);
  date.setDate(date.getDate() - 1);
  return date.toISOString().split("T")[0];
}

function nextDate(d: string) {
  const date = new Date(d);
  date.setDate(date.getDate() + 1);
  return date.toISOString().split("T")[0];
}

export default function TodoView({ todos, date, onDateChange, onTodosChange }: Props) {
  const [newText, setNewText] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const today = todayStr();

  const done = todos.filter(t => t.done).length;
  const remaining = todos.length - done;

  async function addTodo() {
    if (!newText.trim()) return;
    setAdding(true);
    try {
      await api.todos.create(date, newText.trim());
      setNewText("");
      onTodosChange();
    } finally {
      setAdding(false);
    }
  }

  async function toggleTodo(id: string, current: boolean) {
    await api.todos.update(id, { done: !current });
    onTodosChange();
  }

  async function deleteTodo(id: string) {
    await api.todos.delete(id);
    onTodosChange();
  }

  async function saveEdit(id: string) {
    if (!editText.trim()) { setEditingId(null); return; }
    await api.todos.update(id, { text: editText.trim() });
    setEditingId(null);
    onTodosChange();
  }

  // Sort: incomplete first, then completed
  const sorted = [...todos].sort((a, b) => {
    if (a.done === b.done) return a.order - b.order;
    return a.done ? 1 : -1;
  });

  return (
    <div className="h-screen overflow-y-auto p-5">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <button onClick={() => onDateChange(prevDate(date))} className="text-[#555] hover:text-white px-2 py-1 rounded hover:bg-[#1e1e38] text-sm transition-all">◀</button>
        <div>
          <h1 className="text-xl font-bold text-white">{date === today ? "Today" : formatDate(date)}</h1>
          {date !== today && <p className="text-xs text-[#555]">{formatDate(date)}</p>}
        </div>
        <button onClick={() => onDateChange(nextDate(date))} className="text-[#555] hover:text-white px-2 py-1 rounded hover:bg-[#1e1e38] text-sm transition-all">▶</button>
        {date !== today && (
          <button onClick={() => onDateChange(today)} className="ml-2 text-xs text-[#9d94ff] hover:text-white border border-[#2a2a5a] px-2 py-1 rounded-lg transition-all">Today</button>
        )}
      </div>

      {/* Date picker */}
      <div className="mb-5 flex items-center gap-2">
        <input
          type="date"
          value={date}
          onChange={e => onDateChange(e.target.value)}
          className="bg-[#0a0a18] border border-[#2a2a4a] rounded-lg px-3 py-1.5 text-xs text-[#aaa] outline-none focus:border-[#6c63ff] cursor-pointer"
        />
        {todos.length > 0 && (
          <span className="text-xs text-[#555]">{remaining} remaining · {done} done</span>
        )}
      </div>

      {/* Progress */}
      {todos.length > 0 && (
        <div className="mb-5">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] text-[#555] uppercase tracking-widest">Progress</span>
            <span className="text-[10px] font-bold" style={{ color: done === todos.length ? "#4ade80" : "#9d94ff" }}>
              {Math.round((done / todos.length) * 100)}%
            </span>
          </div>
          <div className="rounded-full h-1.5 bg-[#1e1e38] overflow-hidden">
            <div className="h-full rounded-full transition-all duration-300" style={{ width: `${(done / todos.length) * 100}%`, background: done === todos.length ? "#4ade80" : "#6c63ff" }} />
          </div>
        </div>
      )}

      {/* Add todo input */}
      <div className="flex items-center gap-2 mb-5">
        <input
          ref={inputRef}
          type="text"
          value={newText}
          onChange={e => setNewText(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") addTodo(); }}
          placeholder="Add a task…"
          className="flex-1 bg-[#0a0a18] border border-[#2a2a4a] rounded-xl px-4 py-3 text-sm text-white placeholder-[#444] outline-none focus:border-[#6c63ff] transition-colors"
        />
        <button
          onClick={addTodo}
          disabled={adding || !newText.trim()}
          className="px-4 py-3 text-sm font-bold text-white rounded-xl disabled:opacity-40 transition-all"
          style={{ background: "#6c63ff" }}
        >
          {adding ? "…" : "+"}
        </button>
      </div>

      {/* Empty state */}
      {todos.length === 0 && (
        <div className="text-center py-16 text-[#444]">
          <div className="text-4xl mb-3">✅</div>
          <p className="text-sm">No tasks for this day. Add your first task above.</p>
        </div>
      )}

      {/* Todo list */}
      <div className="space-y-2">
        {sorted.map(todo => (
          <div
            key={todo.id}
            className="group flex items-center gap-3 bg-[#0a0a18] border border-[#1e1e38] rounded-xl px-4 py-3 transition-all hover:border-[#2a2a4a]"
            style={{ opacity: todo.done ? 0.6 : 1 }}
          >
            {/* Checkbox */}
            <button
              onClick={() => toggleTodo(todo.id, todo.done)}
              className="shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-all"
              style={{ background: todo.done ? "#4ade80" : "transparent", borderColor: todo.done ? "#4ade80" : "#333" }}
            >
              {todo.done && (
                <svg viewBox="0 0 10 10" className="w-3 h-3">
                  <polyline points="1.5,5 4,7.5 8.5,2" stroke="#0a1a0a" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>

            {/* Text */}
            {editingId === todo.id ? (
              <input
                autoFocus
                type="text"
                value={editText}
                onChange={e => setEditText(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") saveEdit(todo.id); if (e.key === "Escape") setEditingId(null); }}
                onBlur={() => saveEdit(todo.id)}
                className="flex-1 bg-[#0a0a18] border-b border-[#6c63ff] text-sm text-white outline-none py-0.5"
              />
            ) : (
              <span
                className="flex-1 text-sm cursor-text"
                style={{ color: todo.done ? "#555" : "#c8c8e0", textDecoration: todo.done ? "line-through" : "none" }}
                onDoubleClick={() => { setEditingId(todo.id); setEditText(todo.text); }}
              >
                {todo.text}
              </span>
            )}

            {/* Actions */}
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
              <button
                onClick={() => { setEditingId(todo.id); setEditText(todo.text); }}
                className="text-[#555] hover:text-[#9d94ff] text-xs px-1"
                title="Edit"
              >✏️</button>
              <button
                onClick={() => deleteTodo(todo.id)}
                className="text-[#555] hover:text-red-400 text-xs px-1"
                title="Delete"
              >🗑</button>
            </div>
          </div>
        ))}
      </div>

      {/* All done celebration */}
      {todos.length > 0 && done === todos.length && (
        <div className="mt-6 text-center py-4 rounded-xl border border-[#2a4a30] bg-[#0d2018]">
          <p className="text-sm font-bold text-[#4ade80]">🎉 All done for today!</p>
        </div>
      )}
    </div>
  );
}
