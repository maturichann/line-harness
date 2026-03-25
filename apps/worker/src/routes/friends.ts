import { Hono } from 'hono';
import {
  getFriends,
  getFriendById,
  getFriendCount,
  addTagToFriend,
  removeTagFromFriend,
  getFriendTags,
  getScenarios,
  enrollFriendInScenario,
  jstNow,
} from '@line-crm/db';
import type { Friend as DbFriend, Tag as DbTag } from '@line-crm/db';
import { fireEvent } from '../services/event-bus.js';
import { extractAltText } from '../services/flex-utils.js';
import type { Env } from '../index.js';

const friends = new Hono<Env>();

/** Convert a D1 snake_case Friend row to the shared camelCase shape */
function serializeFriend(row: DbFriend) {
  return {
    id: row.id,
    lineUserId: row.line_user_id,
    displayName: row.display_name,
    pictureUrl: row.picture_url,
    statusMessage: row.status_message,
    isFollowing: Boolean(row.is_following),
    metadata: JSON.parse(row.metadata || '{}'),
    accountId: row.account_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Convert a D1 snake_case Tag row to the shared camelCase shape */
function serializeTag(row: DbTag) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    createdAt: row.created_at,
  };
}

// GET /api/friends - list with pagination
friends.get('/api/friends', async (c) => {
  try {
    const limit = Number(c.req.query('limit') ?? '50');
    const offset = Number(c.req.query('offset') ?? '0');
    const tagId = c.req.query('tagId');
    const accountId = c.req.query('accountId');

    const db = c.env.DB;

    // Count with filters for accurate pagination
    let totalPromise: Promise<number>;
    if (tagId && accountId) {
      totalPromise = db
        .prepare(
          `SELECT COUNT(*) as count FROM friends f
           INNER JOIN friend_tags ft ON ft.friend_id = f.id
           WHERE ft.tag_id = ? AND f.account_id = ?`,
        )
        .bind(tagId, accountId)
        .first<{ count: number }>()
        .then((row) => row?.count ?? 0);
    } else if (tagId) {
      totalPromise = db
        .prepare(
          `SELECT COUNT(*) as count FROM friends f
           INNER JOIN friend_tags ft ON ft.friend_id = f.id
           WHERE ft.tag_id = ?`,
        )
        .bind(tagId)
        .first<{ count: number }>()
        .then((row) => row?.count ?? 0);
    } else if (accountId) {
      totalPromise = db
        .prepare(`SELECT COUNT(*) as count FROM friends WHERE account_id = ?`)
        .bind(accountId)
        .first<{ count: number }>()
        .then((row) => row?.count ?? 0);
    } else {
      totalPromise = getFriendCount(db);
    }

    const [items, total] = await Promise.all([
      getFriends(db, { limit, offset, tagId, accountId }),
      totalPromise,
    ]);

    // Fetch tags for each friend in parallel so the list response includes tags
    const itemsWithTags = await Promise.all(
      items.map(async (friend) => {
        const tags = await getFriendTags(db, friend.id);
        return { ...serializeFriend(friend), tags: tags.map(serializeTag) };
      }),
    );

    return c.json({
      success: true,
      data: {
        items: itemsWithTags,
        total,
        page: Math.floor(offset / limit) + 1,
        limit,
        hasNextPage: offset + limit < total,
      },
    });
  } catch (err) {
    console.error('GET /api/friends error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// GET /api/friends/count - friend count (must be before /:id)
friends.get('/api/friends/count', async (c) => {
  try {
    const accountId = c.req.query('accountId') ?? undefined;
    let count: number;
    if (accountId) {
      const row = await c.env.DB.prepare('SELECT COUNT(*) as c FROM friends WHERE account_id = ?').bind(accountId).first<{ c: number }>();
      count = row?.c ?? 0;
    } else {
      count = await getFriendCount(c.env.DB);
    }
    return c.json({ success: true, data: { count } });
  } catch (err) {
    console.error('GET /api/friends/count error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// GET /api/friends/stats - dashboard statistics
friends.get('/api/friends/stats', async (c) => {
  try {
    const db = c.env.DB;
    const accountId = c.req.query('accountId');
    const where = accountId ? 'WHERE account_id = ?' : '';
    const whereAnd = accountId ? 'AND f.account_id = ?' : '';

    const binds = accountId ? [accountId] : [];

    const [total, following, blocked, todayNew, tagStats] = await Promise.all([
      db.prepare(`SELECT COUNT(*) as c FROM friends ${where}`).bind(...binds).first<{ c: number }>(),
      db.prepare(`SELECT COUNT(*) as c FROM friends ${where ? 'WHERE account_id = ? AND is_following = 1' : 'WHERE is_following = 1'}`).bind(...binds).first<{ c: number }>(),
      db.prepare(`SELECT COUNT(*) as c FROM friends ${where ? 'WHERE account_id = ? AND is_following = 0' : 'WHERE is_following = 0'}`).bind(...binds).first<{ c: number }>(),
      db.prepare(`SELECT COUNT(*) as c FROM friends WHERE created_at >= date('now', '+9 hours', 'start of day', '-9 hours') ${accountId ? 'AND account_id = ?' : ''}`).bind(...binds).first<{ c: number }>(),
      db.prepare(`
        SELECT t.name, t.color, COUNT(ft.friend_id) as count
        FROM tags t
        LEFT JOIN friend_tags ft ON ft.tag_id = t.id
        ${accountId ? 'LEFT JOIN friends f ON f.id = ft.friend_id' : ''}
        ${accountId ? 'WHERE t.account_id = ? AND (ft.friend_id IS NULL OR f.account_id = ?)' : ''}
        GROUP BY t.id
        ORDER BY count DESC
      `).bind(...(accountId ? [accountId, accountId] : [])).all<{ name: string; color: string; count: number }>(),
    ]);

    const totalCount = total?.c ?? 0;
    const followingCount = following?.c ?? 0;
    const blockedCount = blocked?.c ?? 0;
    const blockRate = totalCount > 0 ? Math.round((blockedCount / totalCount) * 1000) / 10 : 0;

    return c.json({
      success: true,
      data: {
        total: totalCount,
        following: followingCount,
        blocked: blockedCount,
        blockRate,
        todayNew: todayNew?.c ?? 0,
        tagStats: (tagStats.results ?? []).map((t) => ({
          name: t.name,
          color: t.color,
          count: t.count,
        })),
      },
    });
  } catch (err) {
    console.error('GET /api/friends/stats error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// GET /api/friends/:id - get single friend with tags
friends.get('/api/friends/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const db = c.env.DB;

    const [friend, tags] = await Promise.all([
      getFriendById(db, id),
      getFriendTags(db, id),
    ]);

    if (!friend) {
      return c.json({ success: false, error: 'Friend not found' }, 404);
    }

    return c.json({
      success: true,
      data: {
        ...serializeFriend(friend),
        tags: tags.map(serializeTag),
      },
    });
  } catch (err) {
    console.error('GET /api/friends/:id error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// POST /api/friends/:id/tags - add tag
friends.post('/api/friends/:id/tags', async (c) => {
  try {
    const friendId = c.req.param('id');
    const body = await c.req.json<{ tagId: string }>();

    if (!body.tagId) {
      return c.json({ success: false, error: 'tagId is required' }, 400);
    }

    const db = c.env.DB;
    await addTagToFriend(db, friendId, body.tagId);

    // Enroll in tag_added scenarios that match this tag（同アカウントのみ）
    const friend = await getFriendById(db, friendId);
    const allScenarios = await getScenarios(db, friend?.account_id ?? undefined);
    for (const scenario of allScenarios) {
      if (scenario.trigger_type === 'tag_added' && scenario.is_active && scenario.trigger_tag_id === body.tagId) {
        const existing = await db
          .prepare(`SELECT id FROM friend_scenarios WHERE friend_id = ? AND scenario_id = ?`)
          .bind(friendId, scenario.id)
          .first();
        if (!existing) {
          await enrollFriendInScenario(db, friendId, scenario.id);
        }
      }
    }

    // イベントバス発火: tag_change（アカウント別トークン）
    let tagEventToken = c.env.LINE_CHANNEL_ACCESS_TOKEN;
    if (friend?.account_id) {
      const { getLineAccountById } = await import('@line-crm/db');
      const acct = await getLineAccountById(db, friend.account_id);
      if (acct) tagEventToken = acct.channel_access_token;
    }
    await fireEvent(db, 'tag_change', { friendId, eventData: { tagId: body.tagId, action: 'add' } }, tagEventToken);

    return c.json({ success: true, data: null }, 201);
  } catch (err) {
    console.error('POST /api/friends/:id/tags error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// DELETE /api/friends/:id/tags/:tagId - remove tag
friends.delete('/api/friends/:id/tags/:tagId', async (c) => {
  try {
    const friendId = c.req.param('id');
    const tagId = c.req.param('tagId');

    const db = c.env.DB;
    await removeTagFromFriend(db, friendId, tagId);

    // イベントバス発火: tag_change（アカウント別トークン）
    let rmTagToken = c.env.LINE_CHANNEL_ACCESS_TOKEN;
    const rmFriend = await getFriendById(db, friendId);
    if (rmFriend?.account_id) {
      const { getLineAccountById } = await import('@line-crm/db');
      const acct = await getLineAccountById(db, rmFriend.account_id);
      if (acct) rmTagToken = acct.channel_access_token;
    }
    await fireEvent(db, 'tag_change', { friendId, eventData: { tagId, action: 'remove' } }, rmTagToken);

    return c.json({ success: true, data: null });
  } catch (err) {
    console.error('DELETE /api/friends/:id/tags/:tagId error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// PUT /api/friends/:id/metadata - merge metadata fields
friends.put('/api/friends/:id/metadata', async (c) => {
  try {
    const friendId = c.req.param('id');
    const db = c.env.DB;

    const friend = await getFriendById(db, friendId);
    if (!friend) {
      return c.json({ success: false, error: 'Friend not found' }, 404);
    }

    const body = await c.req.json<Record<string, unknown>>();
    const existing = JSON.parse(friend.metadata || '{}');
    const merged = { ...existing, ...body };
    const now = jstNow();

    await db
      .prepare('UPDATE friends SET metadata = ?, updated_at = ? WHERE id = ?')
      .bind(JSON.stringify(merged), now, friendId)
      .run();

    const updated = await getFriendById(db, friendId);
    const tags = await getFriendTags(db, friendId);

    return c.json({
      success: true,
      data: {
        ...serializeFriend(updated!),
        tags: tags.map(serializeTag),
      },
    });
  } catch (err) {
    console.error('PUT /api/friends/:id/metadata error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// POST /api/friends/:id/messages - send message to friend
friends.post('/api/friends/:id/messages', async (c) => {
  try {
    const friendId = c.req.param('id');
    const body = await c.req.json<{
      messageType?: string;
      content: string;
    }>();

    if (!body.content) {
      return c.json({ success: false, error: 'content is required' }, 400);
    }

    const db = c.env.DB;
    const friend = await getFriendById(db, friendId);
    if (!friend) {
      return c.json({ success: false, error: 'Friend not found' }, 404);
    }

    const { LineClient } = await import('@line-crm/line-sdk');
    let accessToken = c.env.LINE_CHANNEL_ACCESS_TOKEN;
    if (friend.account_id) {
      const { getLineAccountById } = await import('@line-crm/db');
      const account = await getLineAccountById(db, friend.account_id);
      if (account) accessToken = account.channel_access_token;
    }
    const lineClient = new LineClient(accessToken);
    const messageType = body.messageType ?? 'text';

    if (messageType === 'text') {
      await lineClient.pushMessage(friend.line_user_id, [{ type: 'text', text: body.content }]);
    } else if (messageType === 'flex') {
      const contents = JSON.parse(body.content);
      await lineClient.pushMessage(friend.line_user_id, [{ type: 'flex', altText: extractAltText(contents), contents }]);
    } else if (messageType === 'image') {
      const parsed = JSON.parse(body.content);
      await lineClient.pushMessage(friend.line_user_id, [{
        type: 'image',
        originalContentUrl: parsed.originalContentUrl,
        previewImageUrl: parsed.previewImageUrl,
      }]);
    }

    // Log outgoing message
    const logId = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO messages_log (id, friend_id, direction, message_type, content, broadcast_id, scenario_step_id, created_at)
         VALUES (?, ?, 'outgoing', ?, ?, NULL, NULL, ?)`,
      )
      .bind(logId, friend.id, messageType, body.content, jstNow())
      .run();

    return c.json({ success: true, data: { messageId: logId } });
  } catch (err) {
    console.error('POST /api/friends/:id/messages error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

export { friends };
