'use client'

import { useState, useEffect, useCallback } from 'react'
import Header from '@/components/layout/header'
import { fetchApi } from '@/lib/api'
import CcPromptButton from '@/components/cc-prompt-button'

interface AutoReply {
  id: string
  keyword: string
  matchType: string
  responseType: string
  responseContent: string
  isActive: boolean
  createdAt: string
}

interface CreateFormState {
  keyword: string
  matchType: string
  responseContent: string
}

const ccPrompts = [
  {
    title: '自動返信ルール設計',
    prompt: `自動返信ルールの設計をサポートしてください。
1. よくある問い合わせパターンの分析と推奨キーワード
2. 完全一致と部分一致の使い分けのベストプラクティス
3. 返信内容のテンプレート作成のコツ
手順を示してください。`,
  },
  {
    title: '自動返信最適化レポート',
    prompt: `現在の自動返信ルールを分析してください。
1. キーワードの重複や競合がないかチェック
2. カバーされていない問い合わせパターンの特定
3. 返信内容の改善提案とA/Bテストの設計
結果をレポートしてください。`,
  },
]

export default function AutoRepliesPage() {
  const [rules, setRules] = useState<AutoReply[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState<CreateFormState>({
    keyword: '',
    matchType: 'contains',
    responseContent: '',
  })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const loadRules = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchApi<{ success: boolean; data: AutoReply[]; error?: string }>('/api/auto-replies')
      if (res.success) {
        setRules(res.data)
      } else {
        setError(res.error || '自動返信ルールの読み込みに失敗しました。')
      }
    } catch {
      setError('自動返信ルールの読み込みに失敗しました。もう一度お試しください。')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRules()
  }, [loadRules])

  const handleCreate = async () => {
    if (!form.keyword.trim()) {
      setFormError('キーワードを入力してください')
      return
    }
    if (!form.responseContent.trim()) {
      setFormError('返信内容を入力してください')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const res = await fetchApi<{ success: boolean; error?: string }>('/api/auto-replies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyword: form.keyword,
          matchType: form.matchType,
          responseContent: form.responseContent,
        }),
      })
      if (res.success) {
        setShowCreate(false)
        setForm({ keyword: '', matchType: 'contains', responseContent: '' })
        loadRules()
      } else {
        setFormError(res.error || '作成に失敗しました')
      }
    } catch {
      setFormError('作成に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (id: string, current: boolean) => {
    try {
      await fetchApi(`/api/auto-replies/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !current }),
      })
      loadRules()
    } catch {
      setError('ステータスの変更に失敗しました')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('この自動返信ルールを削除しますか？')) return
    try {
      await fetchApi(`/api/auto-replies/${id}`, { method: 'DELETE' })
      loadRules()
    } catch {
      setError('削除に失敗しました')
    }
  }

  const totalRules = rules.length
  const activeRules = rules.filter((r) => r.isActive).length

  return (
    <div>
      <Header
        title="自動返信ルール"
        action={
          <button
            onClick={() => setShowCreate(true)}
            className="px-4 py-2 text-sm font-medium text-white rounded-lg transition-opacity hover:opacity-90"
            style={{ backgroundColor: '#06C755' }}
          >
            + 新規ルール
          </button>
        }
      />

      {/* Summary stats */}
      {!loading && (
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500">ルール総数</p>
            <p className="text-2xl font-bold text-gray-900">{totalRules}</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500">有効なルール</p>
            <p className="text-2xl font-bold" style={{ color: '#06C755' }}>{activeRules}</p>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Create form */}
      {showCreate && (
        <div className="mb-6 bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 className="text-sm font-semibold text-gray-800 mb-4">新規自動返信ルールを作成</h2>
          <div className="space-y-4 max-w-lg">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">キーワード <span className="text-red-500">*</span></label>
              <input
                type="text"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="例: 営業時間、料金"
                value={form.keyword}
                onChange={(e) => setForm({ ...form, keyword: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">マッチタイプ</label>
              <select
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                value={form.matchType}
                onChange={(e) => setForm({ ...form, matchType: e.target.value })}
              >
                <option value="exact">完全一致</option>
                <option value="contains">部分一致</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">返信内容 <span className="text-red-500">*</span></label>
              <textarea
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                rows={4}
                placeholder="自動返信するメッセージ内容を入力してください"
                value={form.responseContent}
                onChange={(e) => setForm({ ...form, responseContent: e.target.value })}
              />
            </div>

            {formError && <p className="text-xs text-red-600">{formError}</p>}

            <div className="flex gap-2">
              <button
                onClick={handleCreate}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white rounded-lg disabled:opacity-50 transition-opacity"
                style={{ backgroundColor: '#06C755' }}
              >
                {saving ? '作成中...' : '作成'}
              </button>
              <button
                onClick={() => { setShowCreate(false); setFormError('') }}
                className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                キャンセル
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loading skeleton */}
      {loading ? (
        <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-400">読み込み中...</div>
      ) : rules.length === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-400">自動返信ルールがまだありません</div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">キーワード</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">マッチタイプ</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">返信内容</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">ステータス</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {rules.map((rule) => (
                <tr key={rule.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm font-medium text-gray-900">{rule.keyword}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      rule.matchType === 'exact'
                        ? 'bg-purple-100 text-purple-700'
                        : 'bg-blue-100 text-blue-700'
                    }`}>
                      {rule.matchType === 'exact' ? '完全一致' : '部分一致'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 max-w-xs truncate">
                    {rule.responseContent.length > 50
                      ? `${rule.responseContent.slice(0, 50)}...`
                      : rule.responseContent}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleToggleActive(rule.id, rule.isActive)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        rule.isActive ? 'bg-green-500' : 'bg-gray-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          rule.isActive ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDelete(rule.id)}
                      className="text-red-500 hover:text-red-700 text-sm"
                    >
                      削除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
      <CcPromptButton prompts={ccPrompts} />
    </div>
  )
}
