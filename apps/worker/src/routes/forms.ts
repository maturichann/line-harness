import { Hono } from 'hono';
import {
  getForms,
  getFormById,
  createForm,
  updateForm,
  deleteForm,
  getFormSubmissions,
  createFormSubmission,
  jstNow,
} from '@line-crm/db';
import { getFriendByLineUserId, getFriendById } from '@line-crm/db';
import { addTagToFriend, enrollFriendInScenario } from '@line-crm/db';
import type { Form as DbForm, FormSubmission as DbFormSubmission } from '@line-crm/db';
import type { Env } from '../index.js';

const forms = new Hono<Env>();

function serializeForm(row: DbForm) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    fields: JSON.parse(row.fields || '[]') as unknown[],
    onSubmitTagId: row.on_submit_tag_id,
    onSubmitScenarioId: row.on_submit_scenario_id,
    saveToMetadata: Boolean(row.save_to_metadata),
    isActive: Boolean(row.is_active),
    submitCount: row.submit_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializeSubmission(row: DbFormSubmission) {
  return {
    id: row.id,
    formId: row.form_id,
    friendId: row.friend_id,
    data: JSON.parse(row.data || '{}') as Record<string, unknown>,
    createdAt: row.created_at,
  };
}

// GET /api/forms — list all forms
forms.get('/api/forms', async (c) => {
  try {
    const accountId = c.req.query('accountId') ?? undefined;
    const items = await getForms(c.env.DB, accountId);
    return c.json({ success: true, data: items.map(serializeForm) });
  } catch (err) {
    console.error('GET /api/forms error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// GET /api/forms/:id — get form
forms.get('/api/forms/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const form = await getFormById(c.env.DB, id);
    if (!form) {
      return c.json({ success: false, error: 'Form not found' }, 404);
    }
    return c.json({ success: true, data: serializeForm(form) });
  } catch (err) {
    console.error('GET /api/forms/:id error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// POST /api/forms — create form
forms.post('/api/forms', async (c) => {
  try {
    const body = await c.req.json<{
      name: string;
      description?: string | null;
      fields?: unknown[];
      onSubmitTagId?: string | null;
      onSubmitScenarioId?: string | null;
      saveToMetadata?: boolean;
    }>();

    if (!body.name) {
      return c.json({ success: false, error: 'name is required' }, 400);
    }

    const accountId = c.req.query('accountId') ?? null;
    const form = await createForm(c.env.DB, {
      name: body.name,
      description: body.description ?? null,
      fields: JSON.stringify(body.fields ?? []),
      onSubmitTagId: body.onSubmitTagId ?? null,
      onSubmitScenarioId: body.onSubmitScenarioId ?? null,
      saveToMetadata: body.saveToMetadata,
      accountId,
    });

    return c.json({ success: true, data: serializeForm(form) }, 201);
  } catch (err) {
    console.error('POST /api/forms error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// PUT /api/forms/:id — update form
forms.put('/api/forms/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json<{
      name?: string;
      description?: string | null;
      fields?: unknown[];
      onSubmitTagId?: string | null;
      onSubmitScenarioId?: string | null;
      saveToMetadata?: boolean;
      isActive?: boolean;
    }>();

    const updated = await updateForm(c.env.DB, id, {
      name: body.name,
      description: body.description,
      fields: body.fields !== undefined ? JSON.stringify(body.fields) : undefined,
      onSubmitTagId: body.onSubmitTagId,
      onSubmitScenarioId: body.onSubmitScenarioId,
      saveToMetadata: body.saveToMetadata,
      isActive: body.isActive,
    });

    if (!updated) {
      return c.json({ success: false, error: 'Form not found' }, 404);
    }

    return c.json({ success: true, data: serializeForm(updated) });
  } catch (err) {
    console.error('PUT /api/forms/:id error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// DELETE /api/forms/:id
forms.delete('/api/forms/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const form = await getFormById(c.env.DB, id);
    if (!form) {
      return c.json({ success: false, error: 'Form not found' }, 404);
    }
    await deleteForm(c.env.DB, id);
    return c.json({ success: true, data: null });
  } catch (err) {
    console.error('DELETE /api/forms/:id error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// GET /api/forms/:id/submissions — list submissions
forms.get('/api/forms/:id/submissions', async (c) => {
  try {
    const id = c.req.param('id');
    const form = await getFormById(c.env.DB, id);
    if (!form) {
      return c.json({ success: false, error: 'Form not found' }, 404);
    }
    const submissions = await getFormSubmissions(c.env.DB, id);
    // 友だち名を付与
    const enriched = await Promise.all(
      submissions.map(async (sub) => {
        const s = serializeSubmission(sub);
        if (sub.friend_id) {
          const friend = await c.env.DB
            .prepare('SELECT display_name, picture_url FROM friends WHERE id = ?')
            .bind(sub.friend_id)
            .first<{ display_name: string | null; picture_url: string | null }>();
          return { ...s, friendName: friend?.display_name || null, friendPicture: friend?.picture_url || null };
        }
        return { ...s, friendName: null, friendPicture: null };
      })
    );
    return c.json({ success: true, data: enriched });
  } catch (err) {
    console.error('GET /api/forms/:id/submissions error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// DELETE /api/forms/:formId/submissions/:subId — delete a submission
forms.delete('/api/forms/:formId/submissions/:subId', async (c) => {
  try {
    const subId = c.req.param('subId');
    await c.env.DB.prepare('DELETE FROM form_submissions WHERE id = ?').bind(subId).run();
    // submit_count を減らす
    const formId = c.req.param('formId');
    await c.env.DB.prepare('UPDATE forms SET submit_count = MAX(submit_count - 1, 0) WHERE id = ?').bind(formId).run();
    return c.json({ success: true, data: null });
  } catch (err) {
    console.error('DELETE submission error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// POST /api/forms/:id/submit — submit form (public, used by LIFF)
forms.post('/api/forms/:id/submit', async (c) => {
  try {
    const formId = c.req.param('id');
    const form = await getFormById(c.env.DB, formId);
    if (!form) {
      return c.json({ success: false, error: 'Form not found' }, 404);
    }
    if (!form.is_active) {
      return c.json({ success: false, error: 'This form is no longer accepting responses' }, 400);
    }

    const body = await c.req.json<{
      lineUserId?: string;
      friendId?: string;
      data?: Record<string, unknown>;
    }>();

    const submissionData = body.data ?? {};

    // Validate required fields
    const fields = JSON.parse(form.fields || '[]') as Array<{
      name: string;
      label: string;
      type: string;
      required?: boolean;
    }>;

    for (const field of fields) {
      if (field.required) {
        const val = submissionData[field.name];
        if (val === undefined || val === null || val === '') {
          return c.json(
            { success: false, error: `${field.label} は必須項目です` },
            400,
          );
        }
      }
    }

    // Resolve friend by lineUserId or friendId
    let friendId: string | null = body.friendId ?? null;
    if (!friendId && body.lineUserId) {
      const friend = await getFriendByLineUserId(c.env.DB, body.lineUserId);
      if (friend) {
        friendId = friend.id;
      }
    }

    // Save submission
    const submission = await createFormSubmission(c.env.DB, {
      formId,
      friendId,
      data: JSON.stringify(submissionData),
    });

    // Side effects (best-effort, don't fail the request)
    if (friendId) {
      const db = c.env.DB;
      const now = jstNow();

      const sideEffects: Promise<unknown>[] = [];

      // Save response data to friend's metadata
      if (form.save_to_metadata) {
        sideEffects.push(
          (async () => {
            const friend = await getFriendById(db, friendId!);
            if (!friend) return;
            const existing = JSON.parse(friend.metadata || '{}') as Record<string, unknown>;
            const merged = { ...existing, ...submissionData };
            await db
              .prepare(`UPDATE friends SET metadata = ?, updated_at = ? WHERE id = ?`)
              .bind(JSON.stringify(merged), now, friendId)
              .run();
          })(),
        );
      }

      // Add tag
      if (form.on_submit_tag_id) {
        sideEffects.push(addTagToFriend(db, friendId, form.on_submit_tag_id));
      }

      // Enroll in scenario
      if (form.on_submit_scenario_id) {
        sideEffects.push(enrollFriendInScenario(db, friendId, form.on_submit_scenario_id));
      }

      // デモグラアンケート: ジャンルタグ + 興味ありタグ + シナリオ登録
      if (form.name.includes('アンケート')) {
        const genreTagMap: Record<string, string> = {
          '恋愛': '6587e68c-40e2-426f-b1f6-56ccf8758c09',
          '仕事': '84f61cb8-7a67-405b-ba3e-79d14a92976f',
          '人間関係': '6eb1829e-4ea4-42cb-9336-6f7d25106fcd',
          '金運': 'c0b06bf7-20ec-49da-90aa-009f54a0d750',
        };
        const genreStr = (submissionData.genre as string) || '';
        for (const [genre, tagId] of Object.entries(genreTagMap)) {
          if (genreStr.includes(genre)) {
            sideEffects.push(addTagToFriend(db, friendId, tagId));
          }
        }
        const interest = submissionData.interest as string;
        if (interest === 'すぐ受けたい' || interest === '少し興味がある') {
          sideEffects.push(addTagToFriend(db, friendId, '442decbd-32a6-4975-b1f7-a6c99704bbed'));
          sideEffects.push(enrollFriendInScenario(db, friendId, 'a97a30e0-7f51-4ebd-ba28-93cdaf7002f3'));
        }
      }

      // フォーム回答後にLINEで確認メッセージを送信
      sideEffects.push(
        (async () => {
          try {
            const friend = await getFriendById(db, friendId!);
            if (!friend) return;
            const { LineClient } = await import('@line-crm/line-sdk');
            let formAccessToken = c.env.LINE_CHANNEL_ACCESS_TOKEN;
            if (friend.account_id) {
              const { getLineAccountById } = await import('@line-crm/db');
              const account = await getLineAccountById(db, friend.account_id);
              if (account) formAccessToken = account.channel_access_token;
            }
            const lineClient = new LineClient(formAccessToken);

            // 回答内容をまとめる
            const summary = fields
              .map((f) => {
                const val = submissionData[f.name];
                return val ? `${f.label}：${val}` : null;
              })
              .filter(Boolean)
              .join('\n');

            // フォーム名に応じてサンクスメッセージを変える
            const issurvey = form.name.includes('アンケート');
            const message = issurvey
              ? `アンケートにご回答いただき\nありがとうございます！\n\nいただいたご意見は\n今後のサービス向上に\n活かしてまいります✨`
              : `お申し込みありがとうございます。\n以下の内容で承りました。\n\n${summary}\n\n確認後、じゅんこから\nご連絡いたしますので\n少々お待ちくださいね✨`;

            await lineClient.pushMessage(friend.line_user_id, [
              { type: 'text', text: message },
            ]);
          } catch (err) {
            console.error('Failed to send form confirmation message:', err);
          }
        })(),
      );

      if (sideEffects.length > 0) {
        await Promise.allSettled(sideEffects);
      }
    }

    return c.json({ success: true, data: serializeSubmission(submission) }, 201);
  } catch (err) {
    console.error('POST /api/forms/:id/submit error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

export { forms };
