'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { fetchApi, getSelectedAccountId } from '@/lib/api'
// Note: fetchApi now auto-appends accountId; manual usage of getSelectedAccountId here is only for account name display

interface FriendStats {
  total: number
  following: number
  blocked: number
  blockRate: number
  todayNew: number
  tagStats: Array<{ name: string; color: string; count: number }>
}

interface ScenarioStat {
  id: string
  name: string
  isActive: boolean
  activeCount: number
  completedCount: number
  totalEnrolled: number
  stepBreakdown: Array<{ step: number; count: number }>
}

export default function DashboardPage() {
  const [friendStats, setFriendStats] = useState<FriendStats | null>(null)
  const [scenarioStats, setScenarioStats] = useState<ScenarioStat[]>([])
  const [loading, setLoading] = useState(true)
  const [accountName, setAccountName] = useState('')

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const accountId = getSelectedAccountId()
        if (accountId) {
          try {
            const acct = await fetchApi<{ success: boolean; data: { name: string } }>(`/api/line-accounts/${accountId}`)
            if (acct.success) setAccountName(acct.data.name)
          } catch { /* ignore */ }
        } else {
          setAccountName('')
        }
        const [fs, ss] = await Promise.allSettled([
          fetchApi<{ success: boolean; data: FriendStats }>('/api/friends/stats'),
          fetchApi<{ success: boolean; data: ScenarioStat[] }>('/api/scenarios/stats'),
        ])
        if (fs.status === 'fulfilled' && fs.value.success) setFriendStats(fs.value.data)
        if (ss.status === 'fulfilled' && ss.value.success) setScenarioStats(ss.value.data)
      } catch { /* ignore */ }
      setLoading(false)
    }
    load()
  }, [])

  if (loading) {
    return (
      <div>
        <h1 className="text-xl font-bold text-gray-900 mb-6">ダッシュボード</h1>
        <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-400">読み込み中...</div>
      </div>
    )
  }

  const fs = friendStats
  const tagsWithCount = fs?.tagStats.filter((t) => t.count > 0) || []
  const tagsZero = fs?.tagStats.filter((t) => t.count === 0) || []

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">ダッシュボード</h1>
        <p className="text-sm text-gray-500 mt-1">{accountName ? `${accountName} LINE公式アカウント` : 'すべてのアカウント'}</p>
      </div>

      {/* メイン数値 */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <p className="text-xs text-gray-500">友だち数</p>
          <p className="text-3xl font-bold text-gray-900">{fs?.total ?? 0}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <p className="text-xs text-gray-500">フォロー中</p>
          <p className="text-3xl font-bold" style={{ color: '#06C755' }}>{fs?.following ?? 0}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <p className="text-xs text-gray-500">ブロック</p>
          <p className="text-3xl font-bold text-red-500">{fs?.blocked ?? 0}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <p className="text-xs text-gray-500">ブロック率</p>
          <p className="text-3xl font-bold" style={{ color: (fs?.blockRate ?? 0) > 10 ? '#EF4444' : '#06C755' }}>{fs?.blockRate ?? 0}%</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <p className="text-xs text-gray-500">今日の新規</p>
          <p className="text-3xl font-bold text-blue-500">{fs?.todayNew ?? 0}</p>
        </div>
      </div>

      {/* タグ別人数 */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <h2 className="text-sm font-semibold text-gray-800 mb-4">タグ別人数</h2>
        {tagsWithCount.length > 0 ? (
          <div className="space-y-3 mb-4">
            {tagsWithCount.map((t) => (
              <div key={t.name} className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                <span className="text-sm text-gray-700 min-w-[140px]">{t.name}</span>
                <div className="flex-1 bg-gray-100 rounded-full h-5 overflow-hidden">
                  <div
                    className="h-5 rounded-full flex items-center justify-end pr-2 text-xs font-bold text-white"
                    style={{
                      backgroundColor: t.color,
                      width: `${Math.max(Math.min((t.count / (fs?.total || 1)) * 100, 100), 8)}%`,
                    }}
                  >
                    {t.count}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400 mb-4">まだタグが付いた友だちはいません</p>
        )}
        {tagsZero.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tagsZero.map((t) => (
              <span key={t.name} className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-400">
                {t.name} 0
              </span>
            ))}
          </div>
        )}
      </div>

      {/* シナリオ統計 */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <h2 className="text-sm font-semibold text-gray-800 mb-4">シナリオ統計</h2>
        {scenarioStats.length === 0 ? (
          <p className="text-sm text-gray-400">シナリオがありません</p>
        ) : (
          <div className="space-y-4">
            {scenarioStats.map((s) => (
              <div key={s.id} className="border border-gray-100 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${s.isActive ? 'bg-green-500' : 'bg-gray-300'}`} />
                    <span className="text-sm font-medium text-gray-900">{s.name}</span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div>
                    <p className="text-lg font-bold" style={{ color: '#06C755' }}>{s.activeCount}</p>
                    <p className="text-xs text-gray-500">進行中</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-blue-500">{s.completedCount}</p>
                    <p className="text-xs text-gray-500">完了</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-gray-700">{s.totalEnrolled}</p>
                    <p className="text-xs text-gray-500">累計</p>
                  </div>
                </div>
                {s.stepBreakdown.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <p className="text-xs text-gray-500 mb-2">ステップ別滞在人数</p>
                    <div className="flex gap-2">
                      {s.stepBreakdown.sort((a, b) => a.step - b.step).map((step) => (
                        <span key={step.step} className="text-xs px-2 py-1 rounded bg-green-50 text-green-700">
                          ステップ{step.step}: {step.count}人
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* クイックリンク */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { href: '/friends', label: '友だち管理', color: '#06C755' },
          { href: '/forms', label: 'フォーム回答', color: '#8B5CF6' },
          { href: '/test-send', label: 'テスト送信', color: '#3B82F6' },
          { href: '/links.html', label: 'リンク集', color: '#F59E0B' },
        ].map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow text-center"
          >
            <p className="text-sm font-medium text-gray-900">{link.label}</p>
            <p className="text-xs mt-1" style={{ color: link.color }}>→</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
