'use client'

import { useState, useEffect, useCallback } from 'react'
import Header from '@/components/layout/header'
import { api, fetchApi } from '@/lib/api'

interface Friend {
  id: string
  displayName: string | null
  pictureUrl: string | null
}

interface Template {
  id: string
  name: string
  category: string
  messageType: string
  messageContent: string
}

interface PinnedFriend {
  id: string
  name: string
}

function getPinned(): PinnedFriend[] {
  if (typeof window === 'undefined') return []
  try {
    return JSON.parse(localStorage.getItem('lh_pinned_friends') || '[]')
  } catch {
    return []
  }
}

function savePinned(pinned: PinnedFriend[]) {
  localStorage.setItem('lh_pinned_friends', JSON.stringify(pinned))
}

export default function TestSendPage() {
  const [friends, setFriends] = useState<Friend[]>([])
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedFriend, setSelectedFriend] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('lh_test_friend') || ''
    }
    return ''
  })
  const [pinnedFriends, setPinnedFriends] = useState<PinnedFriend[]>(getPinned)
  const [sendMode, setSendMode] = useState<'text' | 'template'>('text')
  const [textContent, setTextContent] = useState('')
  const [selectedTemplate, setSelectedTemplate] = useState('')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [friendsRes, templatesRes] = await Promise.all([
        api.friends.list({ limit: '100' }),
        api.templates.list(),
      ])
      if (friendsRes.success) {
        setFriends(friendsRes.data.items)
      }
      if (templatesRes.success) {
        setTemplates(templatesRes.data)
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const selectFriend = (id: string) => {
    setSelectedFriend(id)
    localStorage.setItem('lh_test_friend', id)
  }

  const pinFriend = (id: string) => {
    const friend = friends.find((f) => f.id === id)
    if (!friend) return
    if (pinnedFriends.some((p) => p.id === id)) return
    if (pinnedFriends.length >= 3) {
      setResult({ type: 'error', message: '固定は3人までです。先に解除してください。' })
      return
    }
    const next = [...pinnedFriends, { id, name: friend.displayName || '名前なし' }]
    setPinnedFriends(next)
    savePinned(next)
  }

  const unpinFriend = (id: string) => {
    const next = pinnedFriends.filter((p) => p.id !== id)
    setPinnedFriends(next)
    savePinned(next)
  }

  const handleSend = async () => {
    if (!selectedFriend) {
      setResult({ type: 'error', message: '送信先を選択してください' })
      return
    }

    let messageType = 'text'
    let content = textContent

    if (sendMode === 'template') {
      const tmpl = templates.find((t) => t.id === selectedTemplate)
      if (!tmpl) {
        setResult({ type: 'error', message: 'テンプレートを選択してください' })
        return
      }
      messageType = tmpl.messageType
      content = tmpl.messageContent
    } else {
      if (!textContent.trim()) {
        setResult({ type: 'error', message: 'メッセージを入力してください' })
        return
      }
    }

    setSending(true)
    setResult(null)
    try {
      await fetchApi(`/api/friends/${selectedFriend}/messages`, {
        method: 'POST',
        body: JSON.stringify({ messageType, content }),
      })
      const friendName = friends.find((f) => f.id === selectedFriend)?.displayName || '名前なし'
      setResult({ type: 'success', message: `${friendName} さんに送信しました！LINEを確認してください` })
    } catch {
      setResult({ type: 'error', message: '送信に失敗しました' })
    } finally {
      setSending(false)
    }
  }

  const selectedTemplateName = templates.find((t) => t.id === selectedTemplate)
  const isPinned = (id: string) => pinnedFriends.some((p) => p.id === id)

  return (
    <div>
      <Header title="テスト送信" />

      <div className="max-w-2xl">
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
          メッセージやテンプレートの表示を確認するために、テスト送信できます。よく使う送信先は固定登録（最大3人）できます。
        </div>

        {loading ? (
          <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-400">読み込み中...</div>
        ) : (
          <div className="space-y-6">
            {/* 送信先選択 */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-sm font-semibold text-gray-800 mb-3">1. 送信先を選択</h2>

              {/* 固定メンバー */}
              {pinnedFriends.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs text-gray-500 mb-2">固定メンバー（タップで選択）</p>
                  <div className="flex flex-wrap gap-2">
                    {pinnedFriends.map((p) => (
                      <div key={p.id} className="flex items-center gap-1">
                        <button
                          onClick={() => selectFriend(p.id)}
                          className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                            selectedFriend === p.id
                              ? 'text-white border-transparent'
                              : 'text-gray-700 border-gray-300 hover:bg-gray-50'
                          }`}
                          style={selectedFriend === p.id ? { backgroundColor: '#06C755' } : {}}
                        >
                          {p.name}
                        </button>
                        <button
                          onClick={() => unpinFriend(p.id)}
                          className="text-gray-400 hover:text-red-500 text-xs p-1"
                          title="固定解除"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* セレクトボックス */}
              <div className="flex gap-2">
                <select
                  value={selectedFriend}
                  onChange={(e) => selectFriend(e.target.value)}
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="">友だちを選択してください</option>
                  {friends.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.displayName || '名前なし'} {isPinned(f.id) ? '⭐' : ''}
                    </option>
                  ))}
                </select>
                {selectedFriend && !isPinned(selectedFriend) && pinnedFriends.length < 3 && (
                  <button
                    onClick={() => pinFriend(selectedFriend)}
                    className="px-3 py-2 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    ⭐ 固定する
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-gray-400">
                固定登録: {pinnedFriends.length}/3人
              </p>
            </div>

            {/* メッセージ種類選択 */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-sm font-semibold text-gray-800 mb-3">2. メッセージを選択</h2>

              <div className="flex gap-2 mb-4">
                <button
                  onClick={() => setSendMode('text')}
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                    sendMode === 'text'
                      ? 'text-white'
                      : 'text-gray-600 bg-gray-100 hover:bg-gray-200'
                  }`}
                  style={sendMode === 'text' ? { backgroundColor: '#06C755' } : {}}
                >
                  テキスト入力
                </button>
                <button
                  onClick={() => setSendMode('template')}
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                    sendMode === 'template'
                      ? 'text-white'
                      : 'text-gray-600 bg-gray-100 hover:bg-gray-200'
                  }`}
                  style={sendMode === 'template' ? { backgroundColor: '#06C755' } : {}}
                >
                  テンプレートから選択
                </button>
              </div>

              {sendMode === 'text' ? (
                <textarea
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  placeholder="送信するメッセージを入力"
                  rows={5}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
                />
              ) : (
                <div className="space-y-2">
                  <select
                    value={selectedTemplate}
                    onChange={(e) => setSelectedTemplate(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    <option value="">テンプレートを選択してください</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        [{t.messageType}] {t.name}
                      </option>
                    ))}
                  </select>
                  {selectedTemplateName && (
                    <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                      <p className="text-xs text-gray-500 mb-1">プレビュー</p>
                      <p className="text-sm text-gray-700 whitespace-pre-wrap">
                        {selectedTemplateName.messageType === 'flex'
                          ? '📦 Flex Message（LINEで確認してください）'
                          : selectedTemplateName.messageContent}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 送信 */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-sm font-semibold text-gray-800 mb-3">3. 送信</h2>

              {result && (
                <div
                  className={`mb-4 p-3 rounded-lg text-sm ${
                    result.type === 'success'
                      ? 'bg-green-50 border border-green-200 text-green-700'
                      : 'bg-red-50 border border-red-200 text-red-700'
                  }`}
                >
                  {result.message}
                </div>
              )}

              <button
                onClick={handleSend}
                disabled={sending}
                className="px-6 py-2.5 text-sm font-medium text-white rounded-lg disabled:opacity-50 transition-opacity"
                style={{ backgroundColor: '#06C755' }}
              >
                {sending ? '送信中...' : 'テスト送信する'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
