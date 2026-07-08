import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { getCase } from '../api/intel'

export function CaseDetailPage() {
  const { caseId = '' } = useParams()
  const { data, isLoading } = useQuery({ queryKey: ['case', caseId], queryFn: () => getCase(caseId), enabled: !!caseId })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    )
  }
  if (!data) {
    return (
      <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
        <p className="text-gray-500">案例未找到</p>
      </div>
    )
  }

  const threatLevel = data.case.summary?.threat_level ?? 'unknown'
  const threatColor =
    threatLevel === 'high' ? 'text-red-600 bg-red-50' :
    threatLevel === 'medium' ? 'text-yellow-600 bg-yellow-50' :
    threatLevel === 'low' ? 'text-green-600 bg-green-50' :
    'text-gray-600 bg-gray-100'

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">案例详情</h1>

      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3">
        <div>
          <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">原始文本</span>
          <p className="text-sm text-gray-700 mt-1 bg-gray-50 rounded-lg p-3">{data.case.raw_text}</p>
        </div>
        <div className="flex gap-4">
          <div>
            <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">状态</span>
            <p className="text-sm font-medium text-gray-700 mt-0.5">{data.case.status}</p>
          </div>
          <div>
            <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">威胁等级</span>
            <p className={`text-sm font-medium mt-0.5 inline-block px-2 py-0.5 rounded ${threatColor}`}>{threatLevel}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3">事实列表</h3>
        {data.facts.length === 0 ? (
          <p className="text-sm text-gray-400">暂无事实</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 px-3 text-gray-500 font-medium">主体</th>
                  <th className="text-left py-2 px-3 text-gray-500 font-medium">谓词</th>
                  <th className="text-left py-2 px-3 text-gray-500 font-medium">值</th>
                  <th className="text-left py-2 px-3 text-gray-500 font-medium">来源</th>
                </tr>
              </thead>
              <tbody>
                {data.facts.map((fact: any) => (
                  <tr key={fact.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-2 px-3 font-mono text-xs text-gray-700">{fact.subject}</td>
                    <td className="py-2 px-3 font-mono text-xs text-gray-700">{fact.predicate}</td>
                    <td className="py-2 px-3 font-mono text-xs text-gray-700">{String(fact.value)}</td>
                    <td className="py-2 px-3">
                      <span className={`text-xs px-1.5 py-0.5 rounded ${
                        fact.source === 'extracted' ? 'bg-blue-50 text-blue-600' :
                        fact.source === 'context' ? 'bg-green-50 text-green-600' :
                        fact.source === 'derived' ? 'bg-purple-50 text-purple-600' :
                        'bg-gray-100 text-gray-600'
                      }`}>
                        {fact.source}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
