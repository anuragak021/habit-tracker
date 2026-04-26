import { Hono } from 'hono';
import { cors } from "hono/cors";
import { getCookie } from "hono/cookie";
import { database } from "./database/index";
import { habits, habitLogs, todos, user } from "./database/schema";
import { eq, and, gte, lte, asc } from "drizzle-orm";
import { auth } from "./auth";

// ── Helpers ────────────────────────────────────────────────────────────────────
function nanoid() {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 21);
}

function now() {
  return new Date();
}

const app = new Hono().basePath('/api');
app.use(cors({ origin: "*", credentials: true }));

// ── Auth handler — proxy to better-auth ───────────────────────────────────────
app.all('/auth/*', async (c) => {
  const res = await auth.handler(c.req.raw);
  return res;
});

// ── Auth middleware ────────────────────────────────────────────────────────────
async function getUser(c: any) {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  return session?.user ?? null;
}

// ── Ping ──────────────────────────────────────────────────────────────────────
app.get('/ping', (c) => c.json({ message: `Pong! ${Date.now()}` }));

// ── GET /api/me ───────────────────────────────────────────────────────────────
app.get('/me', async (c) => {
  const u = await getUser(c);
  if (!u) return c.json({ user: null });
  return c.json({ user: u });
});

// ── HABITS ────────────────────────────────────────────────────────────────────

// GET /api/habits — list all habits for user
app.get('/habits', async (c) => {
  const u = await getUser(c);
  if (!u) return c.json({ error: 'Unauthorized' }, 401);
  const month = c.req.query('month'); // "2026-03"
  const db = database;
  let rows = await db.select().from(habits)
    .where(eq(habits.userId, u.id))
    .orderBy(asc(habits.order));
  
  if (month) {
    rows = rows.filter(h => {
      if (!h.targetMonths) return true;
      try {
        const target = JSON.parse(h.targetMonths);
        return Array.isArray(target) ? target.includes(month) : true;
      } catch { return true; }
    });
  }
  
  return c.json({ habits: rows });
});

// POST /api/habits — create a habit
app.post('/habits', async (c) => {
  const u = await getUser(c);
  if (!u) return c.json({ error: 'Unauthorized' }, 401);
  const { name, emoji, targetMonths } = await c.req.json<{ name: string; emoji?: string; targetMonths?: string[] }>();
  if (!name?.trim()) return c.json({ error: 'Name required' }, 400);
  const db = database;

  // Get max order
  const existing = await db.select().from(habits).where(eq(habits.userId, u.id));
  const maxOrder = existing.reduce((m, h) => Math.max(m, h.order), -1);

  const id = nanoid();
  const t = now();
  await db.insert(habits).values({
    id, userId: u.id, name: name.trim(), emoji: emoji ?? '',
    order: maxOrder + 1, 
    targetMonths: targetMonths ? JSON.stringify(targetMonths) : null,
    createdAt: t, updatedAt: t,
  });
  const created = await db.select().from(habits).where(eq(habits.id, id)).limit(1);
  return c.json({ habit: created[0] });
});

// PATCH /api/habits/:id — rename/update
app.patch('/habits/:id', async (c) => {
  const u = await getUser(c);
  if (!u) return c.json({ error: 'Unauthorized' }, 401);
  const { id } = c.req.param();
  const body = await c.req.json<{ name?: string; emoji?: string; order?: number }>();
  const db = database;

  const existing = await db.select().from(habits)
    .where(and(eq(habits.id, id), eq(habits.userId, u.id))).limit(1);
  if (!existing.length) return c.json({ error: 'Not found' }, 404);

  const updates: any = { updatedAt: now() };
  if (body.name !== undefined) updates.name = body.name.trim();
  if (body.emoji !== undefined) updates.emoji = body.emoji;
  if (body.order !== undefined) updates.order = body.order;

  await db.update(habits).set(updates).where(and(eq(habits.id, id), eq(habits.userId, u.id)));
  const updated = await db.select().from(habits).where(eq(habits.id, id)).limit(1);
  return c.json({ habit: updated[0] });
});

// DELETE /api/habits/:id
app.delete('/habits/:id', async (c) => {
  const u = await getUser(c);
  if (!u) return c.json({ error: 'Unauthorized' }, 401);
  const { id } = c.req.param();
  const db = database;
  await db.delete(habits).where(and(eq(habits.id, id), eq(habits.userId, u.id)));
  return c.json({ ok: true });
});

// ── HABIT LOGS ────────────────────────────────────────────────────────────────

// GET /api/logs?month=2026-03 — all logs for a month
app.get('/logs', async (c) => {
  const u = await getUser(c);
  if (!u) return c.json({ error: 'Unauthorized' }, 401);
  const month = c.req.query('month'); // "2026-03"
  if (!month) return c.json({ error: 'month required' }, 400);
  const db = database;
  const rows = await db.select().from(habitLogs)
    .where(and(
      eq(habitLogs.userId, u.id),
      gte(habitLogs.date, `${month}-01`),
      lte(habitLogs.date, `${month}-31`),
    ));
  return c.json({ logs: rows });
});

// GET /api/logs/year?year=2026 — all logs for a year
app.get('/logs/year', async (c) => {
  const u = await getUser(c);
  if (!u) return c.json({ error: 'Unauthorized' }, 401);
  const year = c.req.query('year');
  if (!year) return c.json({ error: 'year required' }, 400);
  const db = database;
  const rows = await db.select().from(habitLogs)
    .where(and(
      eq(habitLogs.userId, u.id),
      gte(habitLogs.date, `${year}-01-01`),
      lte(habitLogs.date, `${year}-12-31`),
    ));
  return c.json({ logs: rows });
});

// POST /api/logs/toggle — toggle a habit log
app.post('/logs/toggle', async (c) => {
  const u = await getUser(c);
  if (!u) return c.json({ error: 'Unauthorized' }, 401);
  const { habitId, date, done } = await c.req.json<{ habitId: string; date: string; done: boolean }>();
  const db = database;

  const existing = await db.select().from(habitLogs)
    .where(and(eq(habitLogs.habitId, habitId), eq(habitLogs.date, date), eq(habitLogs.userId, u.id)))
    .limit(1);

  if (existing.length > 0) {
    await db.update(habitLogs).set({ done })
      .where(and(eq(habitLogs.habitId, habitId), eq(habitLogs.date, date), eq(habitLogs.userId, u.id)));
  } else {
    await db.insert(habitLogs).values({ id: nanoid(), userId: u.id, habitId, date, done });
  }
  return c.json({ ok: true });
});

// ── TODOS ─────────────────────────────────────────────────────────────────────

// GET /api/todos?date=2026-03-25
app.get('/todos', async (c) => {
  const u = await getUser(c);
  if (!u) return c.json({ error: 'Unauthorized' }, 401);
  const date = c.req.query('date');
  if (!date) return c.json({ error: 'date required' }, 400);
  const db = database;
  const rows = await db.select().from(todos)
    .where(and(eq(todos.userId, u.id), eq(todos.date, date)))
    .orderBy(asc(todos.order));
  return c.json({ todos: rows });
});

// POST /api/todos
app.post('/todos', async (c) => {
  const u = await getUser(c);
  if (!u) return c.json({ error: 'Unauthorized' }, 401);
  const { date, text } = await c.req.json<{ date: string; text: string }>();
  if (!text?.trim()) return c.json({ error: 'text required' }, 400);
  const db = database;

  const existing = await db.select().from(todos)
    .where(and(eq(todos.userId, u.id), eq(todos.date, date)));
  const maxOrder = existing.reduce((m, t) => Math.max(m, t.order), -1);

  const id = nanoid();
  await db.insert(todos).values({
    id, userId: u.id, date, text: text.trim(), done: false, order: maxOrder + 1, createdAt: now(),
  });
  const created = await db.select().from(todos).where(eq(todos.id, id)).limit(1);
  return c.json({ todo: created[0] });
});

// PATCH /api/todos/:id
app.patch('/todos/:id', async (c) => {
  const u = await getUser(c);
  if (!u) return c.json({ error: 'Unauthorized' }, 401);
  const { id } = c.req.param();
  const body = await c.req.json<{ text?: string; done?: boolean }>();
  const db = database;

  const existing = await db.select().from(todos)
    .where(and(eq(todos.id, id), eq(todos.userId, u.id))).limit(1);
  if (!existing.length) return c.json({ error: 'Not found' }, 404);

  const updates: any = {};
  if (body.text !== undefined) updates.text = body.text.trim();
  if (body.done !== undefined) updates.done = body.done;

  await db.update(todos).set(updates).where(and(eq(todos.id, id), eq(todos.userId, u.id)));
  const updated = await db.select().from(todos).where(eq(todos.id, id)).limit(1);
  return c.json({ todo: updated[0] });
});

// DELETE /api/todos/:id
app.delete('/todos/:id', async (c) => {
  const u = await getUser(c);
  if (!u) return c.json({ error: 'Unauthorized' }, 401);
  const { id } = c.req.param();
  const db = database;
  await db.delete(todos).where(and(eq(todos.id, id), eq(todos.userId, u.id)));
  return c.json({ ok: true });
});

export default app;
