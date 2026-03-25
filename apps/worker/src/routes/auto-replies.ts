import { Hono } from 'hono';
import { jstNow } from '@line-crm/db';
import type { Env } from '../index.js';

const autoReplies = new Hono<Env>();

// 一覧取得
autoReplies.get('/api/auto-replies', async (c) => {
  const db = c.env.DB;
  const accountId = c.req.query('accountId') ?? undefined;
  const sql = accountId
    ? 'SELECT * FROM auto_replies WHERE account_id = ? ORDER BY created_at DESC'
    : 'SELECT * FROM auto_replies ORDER BY created_at DESC';
  const stmt = accountId ? db.prepare(sql).bind(accountId) : db.prepare(sql);
  const result = await stmt.all<{
      id: string;
      keyword: string;
      match_type: string;
      response_type: string;
      response_content: string;
      is_active: number;
      created_at: string;
    }>();

  const data = result.results.map((r) => ({
    id: r.id,
    keyword: r.keyword,
    matchType: r.match_type,
    responseType: r.response_type,
    responseContent: r.response_content,
    isActive: r.is_active === 1,
    createdAt: r.created_at,
  }));

  return c.json({ success: true, data });
});

// 作成
autoReplies.post('/api/auto-replies', async (c) => {
  const db = c.env.DB;
  const accountId = c.req.query('accountId') ?? null;
  const body = await c.req.json<{
    keyword: string;
    matchType: 'exact' | 'contains';
    responseType?: string;
    responseContent: string;
  }>();

  if (!body.keyword || !body.responseContent) {
    return c.json({ success: false, error: 'keyword and responseContent are required' }, 400);
  }

  const id = crypto.randomUUID();
  const now = jstNow();

  await db
    .prepare(
      `INSERT INTO auto_replies (id, keyword, match_type, response_type, response_content, is_active, account_id, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
    )
    .bind(id, body.keyword, body.matchType || 'contains', body.responseType || 'text', body.responseContent, accountId, now)
    .run();

  return c.json({
    success: true,
    data: {
      id,
      keyword: body.keyword,
      matchType: body.matchType || 'contains',
      responseType: body.responseType || 'text',
      responseContent: body.responseContent,
      isActive: true,
      createdAt: now,
    },
  });
});

// 更新
autoReplies.put('/api/auto-replies/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const body = await c.req.json<{
    keyword?: string;
    matchType?: string;
    responseType?: string;
    responseContent?: string;
    isActive?: boolean;
  }>();

  const sets: string[] = [];
  const values: unknown[] = [];

  if (body.keyword !== undefined) {
    sets.push('keyword = ?');
    values.push(body.keyword);
  }
  if (body.matchType !== undefined) {
    sets.push('match_type = ?');
    values.push(body.matchType);
  }
  if (body.responseType !== undefined) {
    sets.push('response_type = ?');
    values.push(body.responseType);
  }
  if (body.responseContent !== undefined) {
    sets.push('response_content = ?');
    values.push(body.responseContent);
  }
  if (body.isActive !== undefined) {
    sets.push('is_active = ?');
    values.push(body.isActive ? 1 : 0);
  }

  if (sets.length === 0) {
    return c.json({ success: false, error: 'No fields to update' }, 400);
  }

  values.push(id);
  await db.prepare(`UPDATE auto_replies SET ${sets.join(', ')} WHERE id = ?`).bind(...values).run();

  const updated = await db.prepare('SELECT * FROM auto_replies WHERE id = ?').bind(id).first<{
    id: string;
    keyword: string;
    match_type: string;
    response_type: string;
    response_content: string;
    is_active: number;
    created_at: string;
  }>();

  if (!updated) {
    return c.json({ success: false, error: 'Not found' }, 404);
  }

  return c.json({
    success: true,
    data: {
      id: updated.id,
      keyword: updated.keyword,
      matchType: updated.match_type,
      responseType: updated.response_type,
      responseContent: updated.response_content,
      isActive: updated.is_active === 1,
      createdAt: updated.created_at,
    },
  });
});

// 削除
autoReplies.delete('/api/auto-replies/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  await db.prepare('DELETE FROM auto_replies WHERE id = ?').bind(id).run();
  return c.json({ success: true, data: null });
});

export { autoReplies };
