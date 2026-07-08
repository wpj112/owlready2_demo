import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { analyze } from '../api/intel'
import { listOntologies } from '../api/ontologies'
import { FactList } from '../components/FactList'
import { ReasoningTimeline } from '../components/ReasoningTimeline'
import type { Fact } from '../types/intel'

const emptyFact = (): Fact => ({
  subject: '',
  predicate: '',
  value: '',
  source: 'input',
  confidence: 1,
})

export function AnalyzePage() {
  const { data: ontologies } = useQuery({ queryKey: ['ontologies'], queryFn: listOntologies })
  const [selectedId, setSelectedId] = useState('')
  const [text, setText] = useState('敌方导弹旅进入发射阵位，防空识别区连续6次被侵入。')
  const [manualFactsEnabled, setManualFactsEnabled] = useState(false)
  const [manualFacts, setManualFacts] = useState<Fact[]>([emptyFact()])

  const defaultId = useMemo(() => selectedId || ontologies?.[0]?.id || '', [ontologies, selectedId])
  const sanitizedFacts = manualFacts
    .map((fact) => ({
      ...fact,
      subject: String(fact.subject).trim(),
      predicate: String(fact.predicate).trim(),
      value: typeof fact.value === 'string' && /^\d+$/.test(fact.value) ? Number(fact.value) : fact.value,
    }))
    .filter((fact) => fact.subject && fact.predicate)

  const mutation = useMutation({
    mutationFn: () => analyze(defaultId, manualFactsEnabled ? '' : text, manualFactsEnabled ? sanitizedFacts : []),
  })

  const updateFact = (index: number, key: keyof Fact, value: string) => {
    setManualFacts((current) =>
      current.map((fact, i) => (i === index ? { ...fact, [key]: key === 'confidence' ? Number(value) || 0 : value } : fact)),
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">情报分析</h1>
        <p className="text-sm text-gray-500 mt-1">对情报文本进行事实提取、推理和动作执行</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">选择本体</label>
          <select
            value={defaultId}
            onChange={(event) => setSelectedId(event.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          >
            {(ontologies || []).map((ontology) => (
              <option key={ontology.id} value={ontology.id}>
                {ontology.name}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={manualFactsEnabled}
            onChange={(event) => setManualFactsEnabled(event.target.checked)}
            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <span className="text-sm text-gray-700">手动输入事实（替代文本提取）</span>
        </label>

        {!manualFactsEnabled && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">情报文本</label>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={5}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-y"
            />
          </div>
        )}

        {manualFactsEnabled && (
          <div className="bg-gray-50 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-700">手动事实</h3>
              <button
                type="button"
                onClick={() => setManualFacts((current) => [...current, emptyFact()])}
                className="text-xs px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                + 添加事实
              </button>
            </div>
            {manualFacts.map((fact, index) => (
              <div key={`manual-fact-${index}`} className="flex items-center gap-2 flex-wrap">
                <input
                  placeholder="主体"
                  value={String(fact.subject)}
                  onChange={(event) => updateFact(index, 'subject', event.target.value)}
                  className="flex-1 min-w-[100px] rounded-md border border-gray-300 px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
                <input
                  placeholder="谓词"
                  value={String(fact.predicate)}
                  onChange={(event) => updateFact(index, 'predicate', event.target.value)}
                  className="flex-1 min-w-[100px] rounded-md border border-gray-300 px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
                <input
                  placeholder="值"
                  value={String(fact.value)}
                  onChange={(event) => updateFact(index, 'value', event.target.value)}
                  className="w-20 rounded-md border border-gray-300 px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
                <input
                  placeholder="置信度"
                  type="number"
                  min="0"
                  max="1"
                  step="0.1"
                  value={String(fact.confidence)}
                  onChange={(event) => updateFact(index, 'confidence', event.target.value)}
                  className="w-20 rounded-md border border-gray-300 px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setManualFacts((current) => current.filter((_, i) => i !== index))}
                  disabled={manualFacts.length === 1}
                  className="text-xs px-2 py-1.5 text-red-600 hover:bg-red-50 rounded-md disabled:opacity-30 transition-colors"
                >
                  删除
                </button>
              </div>
            ))}
          </div>
        )}

        <div>
          <button
            onClick={() => mutation.mutate()}
            disabled={!defaultId || mutation.isPending || (manualFactsEnabled && sanitizedFacts.length === 0)}
            className="inline-flex items-center px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
          >
            {mutation.isPending ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                分析中...
              </>
            ) : (
              '运行分析'
            )}
          </button>
        </div>
      </div>

      {mutation.data && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-900">分析结果</h2>
            <Link
              to={`/cases/${mutation.data.case_id}`}
              className="text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              查看详情 →
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FactList title="输入事实" facts={mutation.data.input_facts} />
            <FactList title="上下文事实" facts={mutation.data.context_facts} />
            <FactList title="推演事实" facts={mutation.data.derived_facts} />
          </div>

          <ReasoningTimeline result={mutation.data} />
        </div>
      )}
    </div>
  )
}
