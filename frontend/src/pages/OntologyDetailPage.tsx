import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { deleteAction, deleteEntity, deleteRelation, deleteRule, getGraph, getOntology, listActions, listEntities, listRelations, listRules } from '../api/ontologies'
import { ActionModal } from '../components/ActionModal'
import { EntityModal } from '../components/EntityModal'
import { GraphView } from '../components/GraphView'
import { RelationModal } from '../components/RelationModal'
import { RuleModal } from '../components/RuleModal'

export function OntologyDetailPage() {
  const { ontologyId = '' } = useParams()
  const qc = useQueryClient()

  const ontology = useQuery({ queryKey: ['ontology', ontologyId], queryFn: () => getOntology(ontologyId), enabled: !!ontologyId })
  const entities = useQuery({ queryKey: ['entities', ontologyId], queryFn: () => listEntities(ontologyId), enabled: !!ontologyId })
  const relations = useQuery({ queryKey: ['relations', ontologyId], queryFn: () => listRelations(ontologyId), enabled: !!ontologyId })
  const rules = useQuery({ queryKey: ['rules', ontologyId], queryFn: () => listRules(ontologyId), enabled: !!ontologyId })
  const actions = useQuery({ queryKey: ['actions', ontologyId], queryFn: () => listActions(ontologyId), enabled: !!ontologyId })
  const graph = useQuery({ queryKey: ['graph', ontologyId], queryFn: () => getGraph(ontologyId), enabled: !!ontologyId })

  const [entityModal, setEntityModal] = useState<{ open: boolean; id?: string }>({ open: false })
  const [relationModal, setRelationModal] = useState<{ open: boolean; id?: string }>({ open: false })
  const [ruleModal, setRuleModal] = useState<{ open: boolean; id?: string }>({ open: false })
  const [actionModal, setActionModal] = useState<{ open: boolean; id?: string }>({ open: false })

  const entity = entities.data?.find((e) => e.id === entityModal.id) ?? null
  const relation = relations.data?.find((r) => r.id === relationModal.id) ?? null
  const rule = rules.data?.find((r) => r.id === ruleModal.id) ?? null
  const action = actions.data?.find((a) => a.id === actionModal.id) ?? null

  const removeEntity = useMutation({ mutationFn: (id: string) => deleteEntity(ontologyId, id), onSuccess: () => qc.invalidateQueries({ queryKey: ['entities', ontologyId] }) })
  const removeRelation = useMutation({ mutationFn: (id: string) => deleteRelation(ontologyId, id), onSuccess: () => { qc.invalidateQueries({ queryKey: ['relations', ontologyId] }); qc.invalidateQueries({ queryKey: ['graph', ontologyId] }) } })
  const removeRule = useMutation({ mutationFn: (id: string) => deleteRule(ontologyId, id), onSuccess: () => qc.invalidateQueries({ queryKey: ['rules', ontologyId] }) })
  const removeAction = useMutation({ mutationFn: (id: string) => deleteAction(ontologyId, id), onSuccess: () => qc.invalidateQueries({ queryKey: ['actions', ontologyId] }) })

  if (ontology.isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    )
  }
  if (!ontology.data) {
    return (
      <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
        <p className="text-gray-500">本体未找到</p>
      </div>
    )
  }

  const Section = ({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) => (
    <div className={`bg-white rounded-xl border border-gray-200 p-5 ${className}`}>
      {children}
    </div>
  )

  const EntityList = () => (
    <Section title="实体">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">实体</h3>
        <button onClick={() => setEntityModal({ open: true })} className="text-xs px-2 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">+ 添加</button>
      </div>
      {entities.isLoading ? <div className="animate-pulse h-20 bg-gray-100 rounded" /> :
       entities.data?.length === 0 ? <p className="text-sm text-gray-400">暂无实体</p> :
       <ul className="space-y-2">
        {entities.data?.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
              <span className="font-medium text-gray-700 truncate">{e.name}</span>
              <span className="text-gray-400 text-xs bg-gray-100 px-1.5 py-0.5 rounded shrink-0">{e.type_name}</span>
            </div>
            <div className="flex gap-1 shrink-0">
              <button onClick={() => setEntityModal({ open: true, id: e.id })} className="text-xs text-gray-400 hover:text-blue-600">编辑</button>
              <button onClick={() => { if (confirm('确认删除此实体？')) removeEntity.mutate(e.id) }} className="text-xs text-gray-400 hover:text-red-600">删除</button>
            </div>
          </li>
        ))}
       </ul>}
    </Section>
  )

  const RelationList = () => (
    <Section title="关系">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">关系</h3>
        <button onClick={() => setRelationModal({ open: true })} className="text-xs px-2 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">+ 添加</button>
      </div>
      {relations.isLoading ? <div className="animate-pulse h-20 bg-gray-100 rounded" /> :
       relations.data?.length === 0 ? <p className="text-sm text-gray-400">暂无关系</p> :
       <ul className="space-y-2">
        {relations.data?.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-green-500 shrink-0" />
              <span className="text-gray-700 truncate">{r.relation_type}</span>
            </div>
            <div className="flex gap-1 shrink-0">
              <button onClick={() => setRelationModal({ open: true, id: r.id })} className="text-xs text-gray-400 hover:text-blue-600 ">编辑</button>
              <button onClick={() => { if (confirm('确认删除此关系？')) removeRelation.mutate(r.id) }} className="text-xs text-gray-400 hover:text-red-600 ">删除</button>
            </div>
          </li>
        ))}
       </ul>}
    </Section>
  )

  const RuleList = () => (
    <Section title="规则">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">规则</h3>
        <button onClick={() => setRuleModal({ open: true })} className="text-xs px-2 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">+ 添加</button>
      </div>
      {rules.isLoading ? <div className="animate-pulse h-20 bg-gray-100 rounded" /> :
       rules.data?.length === 0 ? <p className="text-sm text-gray-400">暂无规则</p> :
       <ul className="space-y-2">
        {rules.data?.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-2 h-2 rounded-full shrink-0 ${r.enabled ? 'bg-green-500' : 'bg-gray-300'}`} />
              <span className="text-gray-700 truncate">{r.name}</span>
              <span className="text-gray-400 text-xs">P{r.priority}</span>
            </div>
            <div className="flex gap-1 shrink-0">
              <button onClick={() => setRuleModal({ open: true, id: r.id })} className="text-xs text-gray-400 hover:text-blue-600 ">编辑</button>
              <button onClick={() => { if (confirm('确认删除此规则？')) removeRule.mutate(r.id) }} className="text-xs text-gray-400 hover:text-red-600 ">删除</button>
            </div>
          </li>
        ))}
       </ul>}
    </Section>
  )

  const ActionList = () => (
    <Section title="动作">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">动作</h3>
        <button onClick={() => setActionModal({ open: true })} className="text-xs px-2 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">+ 添加</button>
      </div>
      {actions.isLoading ? <div className="animate-pulse h-20 bg-gray-100 rounded" /> :
       actions.data?.length === 0 ? <p className="text-sm text-gray-400">暂无动作</p> :
       <ul className="space-y-2">
        {actions.data?.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-2 h-2 rounded-full shrink-0 ${a.enabled ? 'bg-purple-500' : 'bg-gray-300'}`} />
              <span className="text-gray-700 truncate">{a.name}</span>
              <span className="text-gray-400 text-xs bg-gray-100 px-1.5 py-0.5 rounded">{a.handler_name}</span>
            </div>
            <div className="flex gap-1 shrink-0">
              <button onClick={() => setActionModal({ open: true, id: a.id })} className="text-xs text-gray-400 hover:text-blue-600 ">编辑</button>
              <button onClick={() => { if (confirm('确认删除此动作？')) removeAction.mutate(a.id) }} className="text-xs text-gray-400 hover:text-red-600 ">删除</button>
            </div>
          </li>
        ))}
       </ul>}
    </Section>
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{ontology.data.name}</h1>
        <p className="text-sm text-gray-500 mt-1">{ontology.data.description || ontology.data.domain}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <EntityList />
        <RelationList />
        <RuleList />
        <ActionList />
      </div>

      {graph.data && (
        <Section title="图谱">
          <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3">知识图谱</h3>
          <GraphView graph={graph.data} />
        </Section>
      )}

      <EntityModal ontologyId={ontologyId} entity={entity} open={entityModal.open} onClose={() => setEntityModal({ open: false })} />
      <RelationModal ontologyId={ontologyId} relation={relation} open={relationModal.open} onClose={() => setRelationModal({ open: false })} />
      <RuleModal ontologyId={ontologyId} rule={rule} open={ruleModal.open} onClose={() => setRuleModal({ open: false })} />
      <ActionModal ontologyId={ontologyId} action={action} open={actionModal.open} onClose={() => setActionModal({ open: false })} />
    </div>
  )
}
