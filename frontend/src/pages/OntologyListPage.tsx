import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { listOntologies, seedDemo } from '../api/ontologies'
import { OntologyModal } from '../components/OntologyModal'

export function OntologyListPage() {
  const qc = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const { data, isLoading } = useQuery({ queryKey: ['ontologies'], queryFn: listOntologies })
  const seedMutation = useMutation({
    mutationFn: seedDemo,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ontologies'] }),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">本体列表</h1>
          <p className="text-sm text-gray-500 mt-1">管理、创建和浏览知识本体</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center px-4 py-2 bg-white border border-gray-200 text-gray-700 text-sm font-medium rounded-lg hover:border-blue-300 hover:text-blue-700 transition-colors shadow-sm"
          >
            新增本体
          </button>
          <button
            onClick={() => seedMutation.mutate()}
            disabled={seedMutation.isPending}
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
          >
            {seedMutation.isPending ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                加载中...
              </>
            ) : (
              '加载演示数据'
            )}
          </button>
        </div>
      </div>

      {data?.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-200 space-y-3">
          <p className="text-gray-500">暂无本体数据，可以先手动创建一个本体，或者加载演示数据</p>
          <div className="flex items-center justify-center gap-2">
            <button onClick={() => setModalOpen(true)} className="px-4 py-2 text-sm rounded-lg border border-gray-200 hover:border-blue-300 hover:text-blue-700">新增本体</button>
            <button onClick={() => seedMutation.mutate()} disabled={seedMutation.isPending} className="px-4 py-2 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50">
              加载演示数据
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data?.map((ontology) => (
            <Link
              key={ontology.id}
              to={`/ontologies/${ontology.id}`}
              className="block bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md hover:border-blue-300 transition-all"
            >
              <h2 className="font-semibold text-gray-900 text-lg">{ontology.name}</h2>
              <p className="text-sm text-gray-500 mt-1">{ontology.domain}</p>
              {ontology.description && (
                <p className="text-xs text-gray-400 mt-2 line-clamp-2">{ontology.description}</p>
              )}
            </Link>
          ))}
        </div>
      )}

      <OntologyModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  )
}
