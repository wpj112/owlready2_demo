import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { appendCaseEvent, deleteCase, getCaseDetail, getCaseGraph } from '../api/cases'
import { getLlmSettings } from '../api/llm'
import { GraphView } from '../components/GraphView'
import type { CaseEvent } from '../types/case'
import type { ConditionEvaluation, Fact } from '../types/intel'

function summarizeJson(value: Record<string, unknown>) {
  const entries = Object.entries(value ?? {})
  if (entries.length === 0) return '无属性'
  return entries.slice(0, 3).map(([key, item]) => `${key}: ${String(item)}`).join(' · ')
}

function FactTable({ title, facts }: { title: string; facts: Fact[] }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h3 className="text-sm font-semibold text-gray-900 mb-3">{title}</h3>
      {facts.length === 0 ? (
        <p className="text-sm text-gray-400">暂无数据</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2 px-2 text-gray-500 font-medium">主体</th>
                <th className="text-left py-2 px-2 text-gray-500 font-medium">谓词</th>
                <th className="text-left py-2 px-2 text-gray-500 font-medium">值</th>
                <th className="text-left py-2 px-2 text-gray-500 font-medium">来源</th>
              </tr>
            </thead>
            <tbody>
              {facts.map((fact, index) => (
                <tr key={`${title}-${index}-${fact.subject}-${fact.predicate}`} className="border-b border-gray-100 last:border-0">
                  <td className="py-2 px-2 font-mono text-xs text-gray-700">{fact.subject}</td>
                  <td className="py-2 px-2 font-mono text-xs text-gray-700">{fact.predicate}</td>
                  <td className="py-2 px-2 font-mono text-xs text-gray-700">{String(fact.value)}</td>
                  <td className="py-2 px-2 text-xs text-gray-500">{fact.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function StepCard({ step, title, description, children }: { step: number; title: string; description: string; children: ReactNode }) {
  return (
    <section className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
      <div className="flex items-start gap-3">
        <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-sm font-semibold flex items-center justify-center shrink-0">{step}</div>
        <div>
          <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
          <p className="text-xs text-gray-500 mt-1">{description}</p>
        </div>
      </div>
      <div>{children}</div>
    </section>
  )
}

function ConditionRow({ item }: { item: ConditionEvaluation }) {
  return (
    <div className={`rounded-lg border p-3 ${item.matched ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm font-mono text-gray-800">
          {item.subject}.{item.predicate} {item.operator} {String(item.expected)}
        </div>
        <span className={`text-xs px-2 py-1 rounded-full font-medium ${item.matched ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
          {item.matched ? '命中' : '未命中'}
        </span>
      </div>
      {item.matched_fact ? (
        <p className="text-xs text-gray-600 mt-2">
          使用事实：{item.matched_fact.subject} / {item.matched_fact.predicate} / {String(item.matched_fact.value)}
        </p>
      ) : null}
      {!item.matched && item.checked_facts.length > 0 ? (
        <p className="text-xs text-gray-600 mt-2">
          已检查候选：{item.checked_facts.map((fact) => `${fact.subject}/${fact.predicate}/${String(fact.value)}`).join('；')}
        </p>
      ) : null}
      {!item.matched && item.checked_facts.length === 0 ? (
        <p className="text-xs text-gray-500 mt-2">当前事实集中没有找到同主体同谓词的候选事实。</p>
      ) : null}
    </div>
  )
}

function EventCard({ event }: { event: CaseEvent }) {
  const threatLevel = String(event.summary?.threat_level ?? 'unknown')
  const threatColor =
    threatLevel === 'high' ? 'bg-red-50 text-red-700' :
    threatLevel === 'medium' ? 'bg-amber-50 text-amber-700' :
    threatLevel === 'low' ? 'bg-emerald-50 text-emerald-700' :
    'bg-gray-100 text-gray-600'

  return (
    <details className="group bg-white rounded-xl border border-gray-200 p-5 open:border-blue-300 open:shadow-sm" open>
      <summary className="list-none cursor-pointer">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
              <span>{new Date(event.created_at).toLocaleString()}</span>
              <span className="rounded-full bg-gray-100 text-gray-600 px-2 py-1">{event.extraction.provider}</span>
              {event.extraction.model ? <span className="rounded-full bg-blue-50 text-blue-700 px-2 py-1">{event.extraction.model}</span> : null}
              <span className="rounded-full bg-slate-100 text-slate-700 px-2 py-1">模式 {event.extraction.mode}</span>
            </div>
            <p className="text-sm text-gray-800 leading-6">{event.raw_text || '手动事实输入'}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`px-2 py-1 rounded-full font-medium ${threatColor}`}>{threatLevel}</span>
            <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-700">规则 {event.fired_rules.length}</span>
            <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-700">动作 {event.action_runs.length}</span>
            <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-700">
              变更 {event.state_patch.added.length + event.state_patch.updated.length + event.state_patch.removed.length}
            </span>
          </div>
        </div>
      </summary>

      <div className="mt-5 space-y-4 border-t border-gray-100 pt-4">
        <StepCard step={1} title="原始情报" description="先看这一轮到底输入了什么文本，以及抽取器是用什么模式和模型处理的。">
          <div className="rounded-lg bg-gray-50 border border-gray-200 p-4 space-y-2">
            <p className="text-sm text-gray-800 leading-6">{event.raw_text || '本轮使用的是手动事实输入，没有原始文本。'}</p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
              <span>抽取方式：{event.extraction.mode}</span>
              <span>·</span>
              <span>提供方：{event.extraction.provider}</span>
              {event.extraction.model ? <><span>·</span><span>模型：{event.extraction.model}</span></> : null}
            </div>
            {event.extraction.error ? <p className="text-xs text-amber-700">提示：{event.extraction.error}</p> : null}
          </div>
        </StepCard>

        <StepCard step={2} title="事实抽取" description="这一层展示系统从情报里读懂了哪些输入事实，以及推理前带入了哪些上下文事实。">
          <div className="grid gap-4 xl:grid-cols-2">
            <FactTable title="输入事实" facts={event.input_facts} />
            <FactTable title="上下文事实" facts={event.context_facts} />
          </div>
        </StepCard>

        <StepCard step={3} title="规则检查" description="推理引擎会逐条检查规则条件。这里可以看到每个条件如何被验证，以及最终为什么命中。">
          {event.rule_explanations.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-200 p-5 text-sm text-gray-500">本轮没有规则命中，所以推理引擎没有推出新结论。</div>
          ) : (
            <div className="space-y-4">
              {event.rule_explanations.map((rule) => (
                <div key={rule.rule_name} className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-2 justify-between">
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900">{rule.rule_name}</h4>
                      <p className="text-xs text-gray-500 mt-1">匹配模式：{rule.match_mode === 'any' ? '任一条件命中' : '全部条件命中'}</p>
                    </div>
                    <span className="text-xs px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 font-medium">规则已命中</span>
                  </div>
                  <div className="space-y-3">
                    {rule.condition_evaluations.map((item, index) => (
                      <ConditionRow key={`${rule.rule_name}-${index}`} item={item} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </StepCard>

        <StepCard step={4} title="推导结果" description="规则命中后，推理引擎会生成新的结论事实。这些事实不一定直接写在原始情报里。">
          <FactTable title="推演事实" facts={event.derived_facts} />
        </StepCard>

        <StepCard step={5} title="动作与状态变化" description="最后看规则触发了什么动作，以及当前案例状态因此新增、更新或移除了哪些事实。">
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">动作执行</h3>
              {event.action_runs.length === 0 ? (
                <p className="text-sm text-gray-400">本轮没有动作执行</p>
              ) : (
                <div className="space-y-3">
                  {event.action_runs.map((run, index) => (
                    <div key={`${run.action_name}-${index}`} className="rounded-lg border border-gray-100 p-3 bg-gray-50 space-y-1">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-gray-900">{run.action_name}</span>
                        <span className={`text-xs px-2 py-1 rounded-full ${run.status === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                          {run.status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500">{String(run.output.message || '已记录执行结果')}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
              <FactTable title="新增状态" facts={event.state_patch.added} />
              <div className="bg-white rounded-xl border border-gray-200 p-4">
                <h3 className="text-sm font-semibold text-gray-900 mb-3">更新状态</h3>
                {event.state_patch.updated.length === 0 ? (
                  <p className="text-sm text-gray-400">本轮没有更新状态</p>
                ) : (
                  <div className="space-y-3">
                    {event.state_patch.updated.map((item, index) => (
                      <div key={`${item.after.subject}-${item.after.predicate}-${index}`} className="rounded-lg border border-gray-100 bg-gray-50 p-3 text-xs font-mono text-gray-700 space-y-1">
                        <div>{item.before.subject} / {item.before.predicate}</div>
                        <div className="text-gray-500">{String(item.before.value)} → {String(item.after.value)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <FactTable title="移除状态" facts={event.state_patch.removed} />
            </div>
          </div>
        </StepCard>
      </div>
    </details>
  )
}

export function CaseDetailPage() {
  const { caseId = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['case', caseId], queryFn: () => getCaseDetail(caseId), enabled: !!caseId })
  const latestEventId = data?.events?.[0]?.id
  const { data: caseGraph } = useQuery({ queryKey: ['case-graph', caseId, latestEventId], queryFn: () => getCaseGraph(caseId, latestEventId), enabled: !!caseId })
  const { data: llmSettings } = useQuery({ queryKey: ['llm-settings'], queryFn: getLlmSettings })
  const [text, setText] = useState('')
  const [extractionMode, setExtractionMode] = useState<'auto' | 'rule_based' | 'llamaindex'>('auto')

  const appendMutation = useMutation({
    mutationFn: () => appendCaseEvent(caseId, { raw_text: text, extraction_mode: extractionMode }),
    onSuccess: () => {
      setText('')
      void qc.invalidateQueries({ queryKey: ['case', caseId] })
      void qc.invalidateQueries({ queryKey: ['cases'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteCase(caseId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['cases'] })
      navigate('/cases')
    },
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="text-center py-16 bg-white rounded-xl border border-gray-200 space-y-3">
        <p className="text-gray-500">案例未找到</p>
        <Link to="/cases" className="text-blue-600 hover:text-blue-700 font-medium">返回案例列表</Link>
      </div>
    )
  }

  const threatLevel = String(data.summary?.threat_level ?? 'unknown')
  const threatColor =
    threatLevel === 'high' ? 'bg-red-50 text-red-700' :
    threatLevel === 'medium' ? 'bg-amber-50 text-amber-700' :
    threatLevel === 'low' ? 'bg-emerald-50 text-emerald-700' :
    'bg-gray-100 text-gray-600'

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
        <div className="space-y-2">
          <Link to="/cases" className="text-sm text-blue-600 hover:text-blue-700 font-medium">← 返回案例列表</Link>
          <h1 className="text-2xl font-bold text-gray-900">{data.name}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500">
            <span>本体：{data.ontology_name}</span>
            <span>·</span>
            <span>状态：{data.status}</span>
            <span>·</span>
            <span>更新时间：{new Date(data.updated_at).toLocaleString()}</span>
          </div>
        </div>
        <div className="flex items-center gap-3 self-start">
          <span className={`text-sm font-medium px-3 py-1.5 rounded-full ${threatColor}`}>{threatLevel}</span>
          <button
            type="button"
            disabled={deleteMutation.isPending}
            onClick={() => {
              if (!window.confirm(`确认删除案例“${data.name}”吗？这会同时删除它的事件、事实和动作记录。`)) {
                return
              }
              deleteMutation.mutate()
            }}
            className="inline-flex items-center px-4 py-2 bg-white border border-red-200 text-red-600 text-sm font-medium rounded-lg hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {deleteMutation.isPending ? '删除中...' : '删除案例'}
          </button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.7fr,1fr]">
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">事件时间线</h2>
                <p className="text-sm text-gray-500 mt-1">每次新情报都会作为一个事件追加到当前案例，并在已有状态上继续推理。</p>
              </div>
            </div>
            {data.events.length === 0 ? (
              <div className="rounded-lg border border-dashed border-gray-200 p-8 text-center text-sm text-gray-500">
                这个案例还没有事件，先在右侧追加第一条情报。
              </div>
            ) : (
              <div className="space-y-4">
                {data.events.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">追加情报</h2>
              <p className="text-sm text-gray-500 mt-1">这次输入不会新建案例，而是直接推动当前案例继续演化。</p>
            </div>
            <div className="rounded-lg bg-gray-50 border border-gray-200 p-4 text-sm text-gray-600 space-y-1">
              <p>
                当前模型：<span className="font-medium text-gray-800">{llmSettings?.provider || 'openai'}</span>
                <span> · {llmSettings?.model || 'gpt-4o-mini'}</span>
              </p>
              {llmSettings?.provider === 'ollama' ? <p>Ollama 地址：{llmSettings.base_url || '未设置'}</p> : null}
              <Link to="/settings/models" className="inline-flex text-blue-600 hover:text-blue-700 font-medium">去调整模型设置 →</Link>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">抽取模式</label>
              <select
                value={extractionMode}
                onChange={(event) => setExtractionMode(event.target.value as 'auto' | 'rule_based' | 'llamaindex')}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              >
                <option value="auto">自动选择（优先当前 LlamaIndex 配置）</option>
                <option value="rule_based">规则抽取</option>
                <option value="llamaindex">LlamaIndex 结构化抽取</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">情报文本</label>
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                rows={7}
                placeholder="输入新情报，例如：敌方新增21架干扰无人机进入空域，当前雷达已锁定20个目标。"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-y"
              />
            </div>
            <button
              type="button"
              onClick={() => appendMutation.mutate()}
              disabled={!text.trim() || appendMutation.isPending}
              className="w-full inline-flex items-center justify-center px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
            >
              {appendMutation.isPending ? '推理中...' : '追加情报并继续推理'}
            </button>
            {appendMutation.isError && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
                {appendMutation.error instanceof Error ? appendMutation.error.message : '追加情报失败'}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">案例状态图谱</h2>
                <p className="text-sm text-gray-500 mt-1">图谱展示当前案例的实体与关系。绿色表示本轮新增，橙色表示更新，红色虚线表示本轮移除。</p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2 py-1 rounded-full bg-emerald-50 text-emerald-700">新增</span>
                <span className="px-2 py-1 rounded-full bg-amber-50 text-amber-700">更新</span>
                <span className="px-2 py-1 rounded-full bg-red-50 text-red-700">移除</span>
              </div>
            </div>
            {caseGraph ? <GraphView graph={caseGraph} /> : <div className="rounded-lg border border-dashed border-gray-200 p-6 text-sm text-gray-500">暂无可展示的图谱数据。</div>}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">当前状态总览</h2>
              <p className="text-sm text-gray-500 mt-1">这里展示的是当前案例已经沉淀下来的有效世界状态。</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              {data.metrics.map((metric) => (
                <div key={metric.key} className="rounded-lg border border-gray-200 bg-gray-50 p-4">
                  <p className="text-xs text-gray-400">{metric.label}</p>
                  <p className="text-lg font-semibold text-gray-900 mt-1">{metric.value}</p>
                </div>
              ))}
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
                <p className="text-xs text-gray-400">案例内实体</p>
                <p className="text-lg font-semibold text-gray-900 mt-1">{data.case_entities?.length ?? 0}</p>
              </div>
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
                <p className="text-xs text-gray-400">案例内关系</p>
                <p className="text-lg font-semibold text-gray-900 mt-1">{data.case_relations?.length ?? 0}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">当前案例实体</h2>
              <p className="text-sm text-gray-500 mt-1">这些实体只属于当前案例，由当前状态事实同步生成。</p>
            </div>
            {(data.case_entities ?? []).length === 0 ? (
              <div className="rounded-lg border border-dashed border-gray-200 p-6 text-sm text-gray-500">暂无案例实体。</div>
            ) : (
              <div className="space-y-3">
                {(data.case_entities ?? []).map((entity) => (
                  <div key={entity.id} className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-gray-900 truncate">{entity.name}</div>
                        <div className="mt-1 text-xs text-blue-600">{entity.type_name}</div>
                        <div className="mt-2 text-xs text-gray-500">{summarizeJson(entity.properties_json)}</div>
                      </div>
                      <span className="shrink-0 rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-500">{entity.source}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">当前案例关系</h2>
              <p className="text-sm text-gray-500 mt-1">这些关系只连接当前案例内实体，不读取本体全局实例关系。</p>
            </div>
            {(data.case_relations ?? []).length === 0 ? (
              <div className="rounded-lg border border-dashed border-gray-200 p-6 text-sm text-gray-500">暂无案例关系。</div>
            ) : (
              <div className="space-y-3">
                {(data.case_relations ?? []).map((relation) => (
                  <div key={relation.id} className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                    <div className="text-sm font-semibold text-gray-900 break-words">
                      {relation.source_entity_name}
                      <span className="mx-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">{relation.relation_type}</span>
                      {relation.target_entity_name}
                    </div>
                    <div className="mt-2 text-xs text-gray-500">{relation.source}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <FactTable title="当前有效状态事实" facts={data.current_state} />
        </div>
      </div>
    </div>
  )
}
