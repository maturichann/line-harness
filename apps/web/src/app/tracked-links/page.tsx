'use client'

import { useState, useEffect, useCallback } from 'react'
import Header from '@/components/layout/header'
import { fetchApi } from '@/lib/api'
import CcPromptButton from '@/components/cc-prompt-button'

interface TrackedLink {
  id: string
  url: string
  name: string | null
  clickCount: number
  autoTagId: string | null
  autoScenarioId: string | null
  createdAt: string
}

interface CreateFormState {
  url: string
  name: string
}

const TRACKING_BASE_URL = 'https://line-crm-worker.sakai-tools.workers.dev/t'

const ccPrompts = [
  {
    title: 'リンクトラッキング戦略',
    prompt: `リンクトラッキングの活用戦略をサポートしてください。
1. クリック率を上げるためのURL配置・文面の工夫
2. クリックデータを活用したセグメント分類の提案
3. 自動タグ付け・シナリオ連携の効果的な設定方法
手順を示してください。`,
  },
  {
    title: 'クリック分析レポート',
    prompt: `現在のクリックトラッキングデータを分析してください。
1. リンク別のクリック数ランキングと傾向分析
2. クリック率が低いリンクの改善提案
3. クリックデータに基づく友だちのエンゲージメント分析
結果をレポートしてください。`,
  },
]

export default function TrackedLinksPage() {
  const [links, setLinks] = useState<TrackedLink[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState<CreateFormState>({
    url: '',
    name: '',
  })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const loadLinks = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchApi<{ success: boolean; data: TrackedLink[]; error?: string }>('/api/tracked-links')
      if (res.success) {
        setLinks(res.data)
      } else {
        setError(res.error || 'データの取得に失敗しました')
      }
    } catch {
      setError('トラッキングリンクの読み込みに失敗しました。もう一度お試しください。')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadLinks()
  }, [loadLinks])

  const handleCreate = async () => {
    if (!form.url.trim()) {
      setFormError('URLを入力してください')
      return
    }
    try {
      new URL(form.url)
    } catch {
      setFormError('有効なURLを入力してください')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const body: { url: string; name?: string } = { url: form.url }
      if (form.name.trim()) {
        body.name = form.name.trim()
      }
      const res = await fetchApi<{ success: boolean; data: TrackedLink; error?: string }>('/api/tracked-links', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (res.success) {
        setShowCreate(false)
        setForm({ url: '', name: '' })
        loadLinks()
      } else {
        setFormError(res.error || '作成に失敗しました')
      }
    } catch {
      setFormError('作成に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('このトラッキングリンクを削除しますか？')) return
    try {
      await fetchApi<{ success: boolean }>(`/api/tracked-links/${id}`, { method: 'DELETE' })
      loadLinks()
    } catch {
      setError('削除に失敗しました')
    }
  }

  const handleCopyTrackingUrl = async (id: string) => {
    const trackingUrl = `${TRACKING_BASE_URL}/${id}?f={friendId}`
    try {
      await navigator.clipboard.writeText(trackingUrl)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      // fallback
    }
  }

  const totalLinks = links.length
  const totalClicks = links.reduce((sum, l) => sum + l.clickCount, 0)

  return (
    <div>
      <Header
        title="トラッキングリンク"
        action={
          <button
            onClick={() => setShowCreate(true)}
            className="px-4 py-2 text-sm font-medium text-white rounded-lg transition-opacity hover:opacity-90"
            style={{ backgroundColor: '#06C755' }}
          >
            + 新規リンク
          </button>
        }
      />

      {/* Summary stats */}
      {!loading && (
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500">リンク総数</p>
            <p className="text-2xl font-bold text-gray-900">{totalLinks}</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500">総クリック数</p>
            <p className="text-2xl font-bold" style={{ color: '#06C755' }}>{totalClicks}</p>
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
          <h2 className="text-sm font-semibold text-gray-800 mb-4">新規トラッキングリンクを作成</h2>
          <div className="space-y-4 max-w-lg">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">URL <span className="text-red-500">*</span></label>
              <input
                type="url"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="例: https://example.com/lp"
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">名前</label>
              <input
                type="text"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="例: LP用リンク（任意）"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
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

      {/* Loading / Empty / Table */}
      {loading ? (
        <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-400">読み込み中...</div>
      ) : links.length === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-400">トラッキングリンクがまだありません</div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[800px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">リンク名</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">URL</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">トラッキングURL</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">クリック数</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">作成日</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {links.map((link) => (
                <tr key={link.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm font-medium text-gray-900">
                    {link.name || <span className="text-gray-400">未設定</span>}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 max-w-[200px] truncate">
                    <a href={link.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      {link.url}
                    </a>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <code className="text-xs bg-gray-100 px-2 py-1 rounded text-gray-700 max-w-[220px] truncate block">
                        {TRACKING_BASE_URL}/{link.id}?f=&#123;friendId&#125;
                      </code>
                      <button
                        onClick={() => handleCopyTrackingUrl(link.id)}
                        className="text-xs px-2 py-1 rounded transition-colors whitespace-nowrap"
                        style={copiedId === link.id ? { backgroundColor: '#06C755', color: '#fff' } : { backgroundColor: '#f3f4f6', color: '#374151' }}
                      >
                        {copiedId === link.id ? 'コピー済み' : 'コピー'}
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm font-semibold" style={{ color: '#06C755' }}>
                    {link.clickCount}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500">
                    {new Date(link.createdAt).toLocaleDateString('ja-JP')}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDelete(link.id)}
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
