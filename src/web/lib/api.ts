// ── Typed API helpers ─────────────────────────────────────────────────────────

export interface Habit {
  id: string;
  userId: string;
  name: string;
  emoji: string;
  order: number;
  targetMonths: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HabitLog {
  id: string;
  userId: string;
  habitId: string;
  date: string;
  done: boolean;
}

export interface Todo {
  id: string;
  userId: string;
  date: string;
  text: string;
  done: boolean;
  order: number;
  createdAt: string;
}

async function req<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
    credentials: "include",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error((err as any).error ?? res.statusText);
  }
  return res.json();
}

// ── Habits ────────────────────────────────────────────────────────────────────
export const api = {
  habits: {
    list: (month?: string) => req<{ habits: Habit[] }>(month ? `/api/habits?month=${month}` : "/api/habits"),
    create: (name: string, emoji?: string, targetMonths?: string[]) =>
      req<{ habit: Habit }>("/api/habits", {
        method: "POST",
        body: JSON.stringify({ name, emoji, targetMonths }),
      }),
    update: (id: string, data: { name?: string; emoji?: string; order?: number }) =>
      req<{ habit: Habit }>(`/api/habits/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      req<{ ok: boolean }>(`/api/habits/${id}`, { method: "DELETE" }),
  },

  logs: {
    month: (month: string) => req<{ logs: HabitLog[] }>(`/api/logs?month=${month}`),
    year: (year: string) => req<{ logs: HabitLog[] }>(`/api/logs/year?year=${year}`),
    toggle: (habitId: string, date: string, done: boolean) =>
      req<{ ok: boolean }>("/api/logs/toggle", {
        method: "POST",
        body: JSON.stringify({ habitId, date, done }),
      }),
  },

  todos: {
    list: (date: string) => req<{ todos: Todo[] }>(`/api/todos?date=${date}`),
    create: (date: string, text: string) =>
      req<{ todo: Todo }>("/api/todos", {
        method: "POST",
        body: JSON.stringify({ date, text }),
      }),
    update: (id: string, data: { text?: string; done?: boolean }) =>
      req<{ todo: Todo }>(`/api/todos/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      req<{ ok: boolean }>(`/api/todos/${id}`, { method: "DELETE" }),
  },
};
