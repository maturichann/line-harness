'use client'

import { useState, useEffect, useCallback } from 'react'
import Header from '@/components/layout/header'
import { fetchApi } from '@/lib/api'
import CcPromptButton from '@/components/cc-prompt-button'

interface FormField {
  name: string
  type: string
  label: string
  required: boolean
  options?: string[]
}

interface Form {
  id: string
  name: string
  description: string | null
  fields: FormField[]
  submitCount: number
  createdAt: string
}

interface Submission {
  id: string
  formId: string
  friendId: string | null
  friendName: string | null
  friendPicture: string | null
  data: Record<string, string>
  createdAt: string
}

interface CreateFormState {
  name: string
  description: string
  fields: FormField[]
}

const FIELD_TYPES: { value: string; label: string }[] = [
  { value: 'text', label: 'テキスト' },
  { value: 'email', label: 'メール' },
  { value: 'tel', label: '電話番号' },
  { value: 'number', label: '数値' },
  { value: 'textarea', label: 'テキストエリア' },
  { value: 'select', label: 'セレクト' },
  { value: 'radio', label: 'ラジオ' },
  { value: 'checkbox', label: 'チェックボックス' },
  { value: 'date', label: '日付' },
]

const ccPrompts = [
  {
    title: 'フォーム設計アドバイス',
    prompt: 'フォーム設計のアドバイスをお願いします。回答率を高めるフィールド構成を提案してください。',
  },
  {
    title: 'フォーム活用戦略',
    prompt: 'フォームデータの活用戦略を提案してください。セグメント分類やシナリオ連携の方法を教えてください。',
  },
]

export default function FormsPage() {
  const [forms, setForms] = useState<Form[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState<CreateFormState>({ name: '', description: '', fields: [] })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [newField, setNewField] = useState<FormField>({ name: '', type: 'text', label: '', required: false })

  // 回答詳細
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null)
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [loadingSubs, setLoadingSubs] = useState(false)

  const loadForms = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchApi<{ success: boolean; data: Form[]; error?: string }>('/api/forms')
      if (res.success) {
        setForms(res.data)
      } else {
        setError(res.error || '読み込みに失敗しました')
      }
    } catch {
      setError('フォームの読み込みに失敗しました')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadForms() }, [loadForms])

  const loadSubmissions = async (formId: string) => {
    setSelectedFormId(formId)
    setLoadingSubs(true)
    try {
      const res = await fetchApi<{ success: boolean; data: Submission[] }>(`/api/forms/${formId}/submissions`)
      if (res.success) {
        setSubmissions(res.data)
      }
    } catch {
      setSubmissions([])
    } finally {
      setLoadingSubs(false)
    }
  }

  const handleDeleteSubmission = async (subId: string) => {
    if (!selectedFormId) return
    if (!confirm('この回答を削除しますか？')) return
    try {
      await fetchApi(`/api/forms/${selectedFormId}/submissions/${subId}`, { method: 'DELETE' })
      setSubmissions(submissions.filter((s) => s.id !== subId))
      loadForms()
    } catch {
      setError('削除に失敗しました')
    }
  }

  const handleAddField = () => {
    if (!newField.name.trim() || !newField.label.trim()) {
      setFormError('フィールド名とラベルを入力してください')
      return
    }
    setFormError('')
    setForm({ ...form, fields: [...form.fields, { ...newField }] })
    setNewField({ name: '', type: 'text', label: '', required: false })
  }

  const handleCreate = async () => {
    if (!form.name.trim()) { setFormError('フォーム名を入力してください'); return }
    if (form.fields.length === 0) { setFormError('フィールドを1つ以上追加してください'); return }
    setSaving(true)
    setFormError('')
    try {
      const res = await fetchApi<{ success: boolean; error?: string }>('/api/forms', {
        method: 'POST',
        body: JSON.stringify({ name: form.name, description: form.description || undefined, fields: form.fields }),
      })
      if (res.success) {
        setShowCreate(false)
        setForm({ name: '', description: '', fields: [] })
        loadForms()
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
    if (!confirm('このフォームを削除しますか？')) return
    try {
      await fetchApi(`/api/forms/${id}`, { method: 'DELETE' })
      if (selectedFormId === id) { setSelectedFormId(null); setSubmissions([]) }
      loadForms()
    } catch {
      setError('削除に失敗しました')
    }
  }

  const totalForms = forms.length
  const totalSubmissions = forms.reduce((sum, f) => sum + (f.submitCount || 0), 0)
  const selectedForm = forms.find((f) => f.id === selectedFormId)

  return (
    <div>
      <Header
        title="フォーム管理"
        action={
          <button
            onClick={() => setShowCreate(true)}
            className="px-4 py-2 text-sm font-medium text-white rounded-lg transition-opacity hover:opacity-90"
            style={{ backgroundColor: '#06C755' }}
          >
            + 新規フォーム
          </button>
        }
      />

      {!loading && (
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500">フォーム総数</p>
            <p className="text-2xl font-bold text-gray-900">{totalForms}</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500">総回答数</p>
            <p className="text-2xl font-bold" style={{ color: '#06C755' }}>{totalSubmissions}</p>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}

      {showCreate && (
        <div className="mb-6 bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 className="text-sm font-semibold text-gray-800 mb-4">新規フォームを作成</h2>
          <div className="space-y-4 max-w-lg">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">フォーム名 <span className="text-red-500">*</span></label>
              <input type="text" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" placeholder="例: お問い合わせフォーム" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">説明</label>
              <input type="text" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" placeholder="例: 顧客からのお問い合わせ受付用" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-2">フィールド <span className="text-red-500">*</span></label>
              {form.fields.length > 0 && (
                <div className="mb-3 space-y-2">
                  {form.fields.map((field, index) => (
                    <div key={index} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg text-sm">
                      <span className="font-medium text-gray-700">{field.label}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">{field.type}</span>
                      {field.required && <span className="text-xs text-red-500">必須</span>}
                      <button onClick={() => setForm({ ...form, fields: form.fields.filter((_, i) => i !== index) })} className="ml-auto text-red-500 hover:text-red-700 text-xs">削除</button>
                    </div>
                  ))}
                </div>
              )}
              <div className="p-3 border border-dashed border-gray-300 rounded-lg space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">フィールド名</label>
                    <input type="text" className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" placeholder="例: email" value={newField.name} onChange={(e) => setNewField({ ...newField, name: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">ラベル</label>
                    <input type="text" className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" placeholder="例: メールアドレス" value={newField.label} onChange={(e) => setNewField({ ...newField, label: e.target.value })} />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <select className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm" value={newField.type} onChange={(e) => setNewField({ ...newField, type: e.target.value })}>
                    {FIELD_TYPES.map((ft) => (<option key={ft.value} value={ft.value}>{ft.label}</option>))}
                  </select>
                  <label className="flex items-center gap-1 text-xs text-gray-600">
                    <input type="checkbox" checked={newField.required} onChange={(e) => setNewField({ ...newField, required: e.target.checked })} className="rounded border-gray-300" /> 必須
                  </label>
                  <button onClick={handleAddField} className="px-3 py-1.5 text-xs font-medium text-white rounded-lg" style={{ backgroundColor: '#06C755' }}>+ 追加</button>
                </div>
              </div>
            </div>
            {formError && <p className="text-xs text-red-600">{formError}</p>}
            <div className="flex gap-2">
              <button onClick={handleCreate} disabled={saving} className="px-4 py-2 text-sm font-medium text-white rounded-lg disabled:opacity-50" style={{ backgroundColor: '#06C755' }}>{saving ? '作成中...' : '作成'}</button>
              <button onClick={() => { setShowCreate(false); setFormError('') }} className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">キャンセル</button>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-400">読み込み中...</div>
      ) : forms.length === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-400">フォームがまだありません</div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">フォーム名</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">説明</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">フィールド数</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">回答数</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">作成日</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {forms.map((f) => (
                  <tr key={f.id} className={`hover:bg-gray-50 cursor-pointer ${selectedFormId === f.id ? 'bg-green-50' : ''}`} onClick={() => loadSubmissions(f.id)}>
                    <td className="px-4 py-3 text-sm font-medium text-gray-900">{f.name}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{f.description || '-'}</td>
                    <td className="px-4 py-3"><span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">{Array.isArray(f.fields) ? f.fields.length : 0}</span></td>
                    <td className="px-4 py-3 text-sm font-semibold" style={{ color: '#06C755' }}>{f.submitCount || 0}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{new Date(f.createdAt).toLocaleDateString('ja-JP')}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={(e) => { e.stopPropagation(); handleDelete(f.id) }} className="text-red-500 hover:text-red-700 text-sm">削除</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 回答詳細 */}
      {selectedFormId && (
        <div className="mt-6">
          <h2 className="text-lg font-bold text-gray-900 mb-3">
            「{selectedForm?.name}」の回答一覧
          </h2>
          {loadingSubs ? (
            <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-400">読み込み中...</div>
          ) : submissions.length === 0 ? (
            <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-400">まだ回答がありません</div>
          ) : (
            <div className="space-y-3">
              {submissions.map((sub, idx) => (
                <div key={sub.id} className="bg-white rounded-lg border border-gray-200 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      {sub.friendId ? (
                        <a href={`/chats?friendId=${sub.friendId}`} className="flex items-center gap-2 hover:opacity-70 transition-opacity" title="チャットを開く">
                          {sub.friendPicture && (
                            <img src={sub.friendPicture} alt="" className="w-7 h-7 rounded-full cursor-pointer" />
                          )}
                          <span className="text-sm font-semibold text-gray-700 underline decoration-gray-300 cursor-pointer">
                            {sub.friendName || '不明なユーザー'}
                          </span>
                        </a>
                      ) : (
                        <>
                          <span className="w-7 h-7 rounded-full bg-gray-200" />
                          <span className="text-sm font-semibold text-gray-700">不明なユーザー</span>
                        </>
                      )}
                      <span className="text-xs text-gray-400">回答 #{submissions.length - idx}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-400">{new Date(sub.createdAt).toLocaleString('ja-JP')}</span>
                      <button onClick={() => handleDeleteSubmission(sub.id)} className="text-xs text-red-400 hover:text-red-600">削除</button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {Object.entries(typeof sub.data === 'string' ? JSON.parse(sub.data) : sub.data).map(([key, value]) => {
                      const field = selectedForm?.fields?.find((f: FormField) => f.name === key)
                      return (
                        <div key={key} className="flex gap-2 text-sm">
                          <span className="text-gray-500 min-w-[120px]">{field?.label || key}</span>
                          <span className="text-gray-900 font-medium">{String(value) || '-'}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <CcPromptButton prompts={ccPrompts} />
    </div>
  )
}
