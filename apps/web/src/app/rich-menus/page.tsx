'use client'

import { useState, useEffect, useCallback } from 'react'
import Header from '@/components/layout/header'
import { fetchApi } from '@/lib/api'
import CcPromptButton from '@/components/cc-prompt-button'

interface RichMenu {
  richMenuId: string
  name: string
  size: { width: number; height: number }
  chatBarText: string
  selected: boolean
  areas: unknown[]
}

const ccPrompts = [
  {
    title: 'リッチメニューデザイン提案',
    prompt: `リッチメニューのデザインを提案してください。
1. ターゲットユーザーに合わせたメニュー構成（6分割 or 3分割）
2. 各エリアに設定するアクション（URL、メッセージ、ポストバック等）
3. 画像デザインのガイドライン（サイズ: 2500x1686 or 2500x843）
具体的な設計案を示してください。`,
  },
  {
    title: 'リッチメニュー切り替え戦略',
    prompt: `リッチメニューの切り替え戦略を提案してください。
1. ユーザーセグメント別のメニュー出し分け（新規/既存/VIP）
2. タグやスコアに基づく動的切り替えの実装方法
3. A/Bテスト用のメニュー設計
最適な運用プランを示してください。`,
  },
]

export default function RichMenusPage() {
  const [menus, setMenus] = useState<RichMenu[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const loadMenus = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchApi<{ success: boolean; data: RichMenu[] }>('/api/rich-menus')
      if (res.success) {
        setMenus(res.data)
      } else {
        setError('リッチメニューの読み込みに失敗しました。')
      }
    } catch {
      setError('リッチメニューの読み込みに失敗しました。もう一度お試しください。')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadMenus()
  }, [loadMenus])

  const handleSetDefault = async (id: string) => {
    setActionLoading(id)
    try {
      await fetchApi<{ success: boolean }>(`/api/rich-menus/${id}/default`, {
        method: 'POST',
      })
      loadMenus()
    } catch {
      setError('デフォルト設定に失敗しました')
    } finally {
      setActionLoading(null)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('このリッチメニューを削除しますか？')) return
    setActionLoading(id)
    try {
      await fetchApi<{ success: boolean }>(`/api/rich-menus/${id}`, {
        method: 'DELETE',
      })
      loadMenus()
    } catch {
      setError('削除に失敗しました')
    } finally {
      setActionLoading(null)
    }
  }

  const totalMenus = menus.length

  return (
    <div>
      <Header
        title="リッチメニュー管理"
        action={
          <span className="text-xs text-gray-500">
            作成はAPI / Claude Codeから実行
          </span>
        }
      />

      {/* Summary stats */}
      {!loading && (
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500">メニュー総数</p>
            <p className="text-2xl font-bold text-gray-900">{totalMenus}</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500">デフォルト設定済み</p>
            <p className="text-2xl font-bold" style={{ color: '#06C755' }}>
              {menus.filter((m) => m.selected).length}
            </p>
          </div>
        </div>
      )}

      {/* Note */}
      <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg text-blue-700 text-sm">
        リッチメニューの新規作成（画像アップロード含む）は、APIまたはClaude Codeから実行してください。この画面では一覧表示・デフォルト設定・削除が行えます。
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Loading / Empty / Table */}
      {loading ? (
        <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-400">読み込み中...</div>
      ) : menus.length === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-400">リッチメニューがまだありません</div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">メニュー名</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">チャットバーテキスト</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">サイズ</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">エリア数</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {menus.map((menu) => (
                  <tr key={menu.richMenuId} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium text-gray-900">
                      <div className="flex items-center gap-2">
                        {menu.name}
                        {menu.selected && (
                          <span className="text-xs px-2 py-0.5 rounded-full text-white" style={{ backgroundColor: '#06C755' }}>
                            デフォルト
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{menu.chatBarText}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                        {menu.size.width} x {menu.size.height}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{menu.areas.length}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {!menu.selected && (
                          <button
                            onClick={() => handleSetDefault(menu.richMenuId)}
                            disabled={actionLoading === menu.richMenuId}
                            className="px-3 py-1 text-xs font-medium text-white rounded-lg disabled:opacity-50 transition-opacity hover:opacity-90"
                            style={{ backgroundColor: '#06C755' }}
                          >
                            {actionLoading === menu.richMenuId ? '処理中...' : 'デフォルトに設定'}
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(menu.richMenuId)}
                          disabled={actionLoading === menu.richMenuId}
                          className="text-red-500 hover:text-red-700 text-sm disabled:opacity-50"
                        >
                          削除
                        </button>
                      </div>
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
