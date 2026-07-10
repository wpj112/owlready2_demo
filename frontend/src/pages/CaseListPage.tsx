import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createCase, deleteCase, listCases } from '../api/cases'
import { listOntologies } from '../api/ontologies'

export function CaseListPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { data: cases, isLoading } = useQuery({ queryKey: ['cases'], queryFn: listCases })
  const { data: ontologies, isLoading: ontologiesLoading } = useQuery({ queryKey: ['ontologies'], queryFn: listOntologies })
  const [name, setName] = useState('')
  const [ontologyId, setOntologyId] = useState('')

  const createMutation = useMutation({
    mutationFn: () => createCase({ ontology_id: ontologyId, name: name.trim() }),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['cases'] })
      setName('')
      navigate(`/cases/${created.id}`)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (caseId: string) => deleteCase(caseId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['cases'] })
    },
  })

  const canCreate = Boolean(name.trim() && ontologyId)

  if (isLoading || ontologiesLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-gray-900">持续推理案例</h1>
        <p className="text-sm text-gray-500">一个案例就是一个持续演化的战场实例。后续情报会不断追加到同一个案例中继续推理。</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
        <div className="grid gap-4 lg:grid-cols-[1.2fr,1fr]">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">案例名称</label>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="例如：东部防空作战案例"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">绑定本体</label>
            <select
              value={ontologyId}
              onChange={(event) => setOntologyId(event.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            >
              <option value="">请选择本体</option>
              {(ontologies || []).map((ontology) => (
                <option key={ontology.id} value={ontology.id}>
                  {ontology.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => createMutation.mutate()}
            disabled={!canCreate || createMutation.isPending}
            className="inline-flex items-center px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
          >
            {createMutation.isPending ? '创建中...' : '新建持续案例'}
          </button>
          <Link to="/settings/models" className="text-sm text-blue-600 hover:text-blue-700 font-medium">
            调整模型设置 →
          </Link>
        </div>
      </div>

      {cases?.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {cases.map((item) => {
            const threatColor =
              item.threat_level === 'high' ? 'bg-red-50 text-red-700' :
              item.threat_level === 'medium' ? 'bg-amber-50 text-amber-700' :
              item.threat_level === 'low' ? 'bg-emerald-50 text-emerald-700' :
              'bg-gray-100 text-gray-600'

            const deleting = deleteMutation.isPending && deleteMutation.variables === item.id

            return (
              <div key={item.id} className="bg-white rounded-xl border border-gray-200 p-5 hover:border-blue-300 hover:shadow-md transition-all">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <h2 className="text-lg font-semibold text-gray-900 truncate">{item.name}</h2>
                    <p className="text-sm text-gray-500">本体：{item.ontology_name}</p>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${threatColor}`}>{item.threat_level}</span>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3 text-sm">
                  <div>
                    <p className="text-gray-400">状态</p>
                    <p className="text-gray-700 font-medium mt-0.5">{item.status}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">事件数</p>
                    <p className="text-gray-700 font-medium mt-0.5">{item.event_count}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">更新时间</p>
                    <p className="text-gray-700 font-medium mt-0.5">{new Date(item.updated_at).toLocaleString()}</p>
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-3">
                  <Link
                    to={`/cases/${item.id}`}
                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
                  >
                    进入案例
                  </Link>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => {
                      if (!window.confirm(`确认删除案例“${item.name}”吗？这会同时删除它的事件、事实和动作记录。`)) {
                        return
                      }
                      deleteMutation.mutate(item.id)
                    }}
                    className="inline-flex items-center px-4 py-2 bg-white border border-red-200 text-red-600 text-sm font-medium rounded-lg hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {deleting ? '删除中...' : '删除'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-200 space-y-3">
          <p className="text-gray-500">还没有持续案例。先选一个本体，创建你的第一个战场实例。</p>
        </div>
      )}
    </div>
  )
}
