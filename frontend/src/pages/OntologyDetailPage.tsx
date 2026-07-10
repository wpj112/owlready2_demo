import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { deleteNode, deleteRule, getWorkspace } from '../api/ontologies'
import { GraphView } from '../components/GraphView'
import { OntologyNodeModal } from '../components/OntologyNodeModal'
import { RuleModal } from '../components/RuleModal'
import type { OntologyNode, Rule } from '../types/ontology'

const CATEGORY_META: Array<{ type: OntologyNode['node_type']; label: string; accent: string }> = [
  { type: 'entity_type', label: '实体类型', accent: 'bg-blue-500' },
  { type: 'relation_type', label: '关系类型', accent: 'bg-emerald-500' },
  { type: 'attribute_type', label: '属性类型', accent: 'bg-amber-500' },
  { type: 'action_type', label: '动作类型', accent: 'bg-violet-500' },
]

type Selection =
  | { kind: 'node'; id: string }
  | { kind: 'rule'; id: string }
  | null

function buildTree(nodes: OntologyNode[], type: OntologyNode['node_type'], parentId: string | null = null): Array<OntologyNode & { children: OntologyNode[] }> {
  return nodes
    .filter((node) => node.node_type === type && (node.parent_id ?? null) === parentId)
    .map((node) => ({
      ...node,
      children: buildTree(nodes, type, node.id),
    }))
}


export function OntologyDetailPage() {
  const { ontologyId = '' } = useParams()
  const qc = useQueryClient()
  const workspace = useQuery({
    queryKey: ['workspace', ontologyId],
    queryFn: () => getWorkspace(ontologyId),
    enabled: !!ontologyId,
  })

  const [selection, setSelection] = useState<Selection>(null)
  const [nodeModal, setNodeModal] = useState<{ open: boolean; id?: string; initialType?: OntologyNode['node_type']; initialParentId?: string | null }>({ open: false })
  const [ruleModal, setRuleModal] = useState<{ open: boolean; id?: string }>({ open: false })
  const [previewMode, setPreviewMode] = useState<'export' | 'schema' | 'llamaindex'>('export')

  const selectedNode = selection?.kind === 'node'
    ? workspace.data?.nodes.find((node) => node.id === selection.id) ?? null
    : null
  const selectedRule = selection?.kind === 'rule'
    ? workspace.data?.rules.find((rule) => rule.id === selection.id) ?? null
    : null
  const editingNode = workspace.data?.nodes.find((node) => node.id === nodeModal.id) ?? null
  const editingRule = workspace.data?.rules.find((rule) => rule.id === ruleModal.id) ?? null

  const removeNode = useMutation({
    mutationFn: (nodeId: string) => deleteNode(ontologyId, nodeId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workspace', ontologyId] })
      setSelection(null)
    },
  })
  const removeRule = useMutation({
    mutationFn: (ruleId: string) => deleteRule(ontologyId, ruleId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workspace', ontologyId] })
      setSelection(null)
    },
  })
  const trees = useMemo(() => {
    const nodes = workspace.data?.nodes ?? []
    return Object.fromEntries(CATEGORY_META.map((item) => [item.type, buildTree(nodes, item.type)])) as Record<OntologyNode['node_type'], Array<OntologyNode & { children: OntologyNode[] }>>
  }, [workspace.data?.nodes])

  const schemaGraph = useMemo(() => {
    const nodes = workspace.data?.nodes ?? []
    const ontologyNodes = nodes.filter((node) => node.node_type === 'entity_type' || node.node_type === 'relation_type')
    const entityTypeByName = Object.fromEntries(
      nodes.filter((node) => node.node_type === 'entity_type').map((node) => [node.name, node]),
    ) as Record<string, OntologyNode>

    const graphNodes = ontologyNodes.map((node) => ({
      id: node.id,
      label: node.name,
      type_name: node.node_type === 'entity_type' ? '实体类型' : '关系类型',
      properties_json: { description: node.description || '' },
      change_type: 'stable',
    }))

    const graphEdges = [] as Array<{ id: string; source: string; target: string; label: string; change_type: string }>
    for (const node of nodes) {
      if (node.parent_id && (node.node_type === 'entity_type' || node.node_type === 'relation_type')) {
        graphEdges.push({
          id: `${node.id}:is_a:${node.parent_id}`,
          source: node.id,
          target: node.parent_id,
          label: 'is_a',
          change_type: 'stable',
        })
      }

      if (node.node_type !== 'relation_type') continue
      const sourceType = String(node.config_json?.source_type ?? '')
      const targetType = String(node.config_json?.target_type ?? '')
      const source = entityTypeByName[sourceType]
      const target = entityTypeByName[targetType]
      if (!source || !target) continue
      graphEdges.push({
        id: `${source.id}:${node.name}:${target.id}`,
        source: source.id,
        target: target.id,
        label: node.name,
        change_type: 'stable',
      })
    }

    return { nodes: graphNodes, edges: graphEdges }
  }, [workspace.data?.nodes])

  if (workspace.isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    )
  }

  if (!workspace.data) {
    return (
      <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
        <p className="text-gray-500">本体工作台加载失败</p>
      </div>
    )
  }

  const renderBranch = (branch: Array<OntologyNode & { children: OntologyNode[] }>, accent: string, depth = 0) => {
    if (branch.length === 0 && depth === 0) {
      return <div className="text-xs text-gray-400 py-2">暂无节点</div>
    }

    return (
      <ul className="space-y-1">
        {branch.map((node) => {
          const selected = selection?.kind === 'node' && selection.id === node.id
          return (
            <li key={node.id}>
              <div className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${selected ? 'bg-blue-50 border border-blue-200' : 'hover:bg-gray-50 border border-transparent'}`} style={{ marginLeft: depth * 14 }}>
                <button className="flex-1 text-left min-w-0" onClick={() => setSelection({ kind: 'node', id: node.id })}>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${accent}`} />
                    <span className="text-sm font-medium text-gray-800 truncate">{node.name}</span>
                  </div>
                </button>
                <button onClick={() => setNodeModal({ open: true, initialType: node.node_type, initialParentId: node.id })} className="text-xs text-gray-400 hover:text-blue-600">子类</button>
                <button onClick={() => setNodeModal({ open: true, id: node.id })} className="text-xs text-gray-400 hover:text-blue-600">编辑</button>
              </div>
              {node.children.length > 0 && <div className="mt-1">{renderBranch(node.children as Array<OntologyNode & { children: OntologyNode[] }>, accent, depth + 1)}</div>}
            </li>
          )
        })}
      </ul>
    )
  }

  const selectedTitle = selectedNode?.name ?? selectedRule?.name ?? '选择左侧节点或规则'
  const selectedDescription = selectedNode?.description ?? selectedRule?.description ?? '这里展示的是本体定义层，也就是类型、规则、属性和动作，而不是具体实例。'
  const selectedPayload = selectedNode
    ? selectedNode.config_json
    : selectedRule
      ? selectedRule.rule_json
      : { hint: '这里会展示当前选中节点或规则的详细内容。' }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5">
        <h1 className="text-2xl font-bold text-gray-900">{workspace.data.ontology.name}</h1>
        <p className="mt-2 text-sm text-gray-600">{workspace.data.ontology.description || workspace.data.ontology.domain}</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl bg-white/80 border border-blue-100 p-4">
            <div className="text-xs uppercase tracking-[0.22em] text-blue-500">Schema Layer</div>
            <div className="mt-2 text-sm font-semibold text-gray-900">本体定义层</div>
            <p className="mt-1 text-sm text-gray-600">只放概念和约束，比如实体类型、关系类型、属性类型、动作类型、规则。</p>
          </div>
          <div className="rounded-xl bg-white/80 border border-blue-100 p-4">
            <div className="text-xs uppercase tracking-[0.22em] text-emerald-500">Schema Graph</div>
            <div className="mt-2 text-sm font-semibold text-gray-900">本体对象关系图</div>
            <p className="mt-1 text-sm text-gray-600">展示实体类型、关系类型和继承结构之间的连接，不包含任何案例实例。</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">本体定义层</h2>
          <p className="text-sm text-gray-500 mt-1">这里维护类型、规则和抽取约束，不放具体实例。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_META.map((item) => (
            <button key={item.type} onClick={() => setNodeModal({ open: true, initialType: item.type, initialParentId: null })} className="px-3 py-2 text-sm rounded-lg border border-gray-200 bg-white hover:border-blue-300 hover:text-blue-700 transition-colors">
              新增{item.label}
            </button>
          ))}
          <button onClick={() => setRuleModal({ open: true })} className="px-3 py-2 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors">
            新增规则
          </button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr_1.2fr]">
        <section className="bg-white rounded-2xl border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-gray-900">本体空间树</h2>
              <p className="text-xs text-gray-500 mt-1">按类型组织实体、关系、属性、动作与规则。</p>
            </div>
          </div>

          <div className="space-y-4">
            {CATEGORY_META.map((category) => (
              <div key={category.type} className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${category.accent}`} />
                    <h3 className="text-sm font-semibold text-gray-800">{category.label}</h3>
                  </div>
                  <button onClick={() => setNodeModal({ open: true, initialType: category.type, initialParentId: null })} className="text-xs text-gray-500 hover:text-blue-600">新增</button>
                </div>
                {renderBranch(trees[category.type], category.accent)}
              </div>
            ))}

            <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-gray-800">规则</h3>
                <button onClick={() => setRuleModal({ open: true })} className="text-xs text-gray-500 hover:text-blue-600">新增</button>
              </div>
              {workspace.data.rules.length === 0 ? (
                <div className="text-xs text-gray-400 py-2">暂无规则</div>
              ) : (
                <ul className="space-y-1">
                  {workspace.data.rules.map((rule) => {
                    const selected = selection?.kind === 'rule' && selection.id === rule.id
                    return (
                      <li key={rule.id}>
                        <button onClick={() => setSelection({ kind: 'rule', id: rule.id })} className={`w-full text-left rounded-lg px-2 py-2 border ${selected ? 'bg-blue-50 border-blue-200' : 'border-transparent hover:bg-gray-100'}`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-gray-800 truncate">{rule.name}</span>
                            <span className="text-[11px] text-gray-400 shrink-0">P{rule.priority}</span>
                          </div>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-gray-400">Schema Inspector</p>
            <h2 className="text-xl font-semibold text-gray-900 mt-1">{selectedTitle}</h2>
            <p className="text-sm text-gray-500 mt-2 leading-6">{selectedDescription}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {selectedNode && (
              <>
                <button onClick={() => setNodeModal({ open: true, id: selectedNode.id })} className="px-3 py-2 text-sm rounded-lg border border-gray-200 hover:border-blue-300 hover:text-blue-700">编辑节点</button>
                <button onClick={() => { if (confirm('确认删除该本体节点？')) removeNode.mutate(selectedNode.id) }} className="px-3 py-2 text-sm rounded-lg border border-red-200 text-red-600 hover:bg-red-50">删除节点</button>
              </>
            )}
            {selectedRule && (
              <>
                <button onClick={() => setRuleModal({ open: true, id: selectedRule.id })} className="px-3 py-2 text-sm rounded-lg border border-gray-200 hover:border-blue-300 hover:text-blue-700">编辑规则</button>
                <button onClick={() => { if (confirm('确认删除该规则？')) removeRule.mutate(selectedRule.id) }} className="px-3 py-2 text-sm rounded-lg border border-red-200 text-red-600 hover:bg-red-50">删除规则</button>
              </>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-gray-50 border border-gray-100 p-3">
              <div className="text-xs text-gray-400 mb-1">类型</div>
              <div className="text-sm font-medium text-gray-800">{selectedNode?.node_type ?? (selectedRule ? 'rule' : '-')}</div>
            </div>
            <div className="rounded-xl bg-gray-50 border border-gray-100 p-3">
              <div className="text-xs text-gray-400 mb-1">创建时间</div>
              <div className="text-sm font-medium text-gray-800">{selectedNode?.created_at ?? selectedRule?.created_at ?? '-'}</div>
            </div>
          </div>

          <div>
            <div className="text-sm font-semibold text-gray-800 mb-2">详细配置</div>
            <pre className="rounded-xl bg-slate-950 text-slate-100 text-xs leading-6 p-4 overflow-auto max-h-[420px]">{JSON.stringify(selectedPayload, null, 2)}</pre>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-gray-900">导出预览</h2>
              <p className="text-xs text-gray-500 mt-1">这里展示的是本体定义导出，不包含实例数据。</p>
            </div>
            <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden">
              <button onClick={() => setPreviewMode('export')} className={`px-3 py-1.5 text-sm ${previewMode === 'export' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600'}`}>本体 JSON</button>
              <button onClick={() => setPreviewMode('schema')} className={`px-3 py-1.5 text-sm ${previewMode === 'schema' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600'}`}>抽取 Schema</button>
              <button onClick={() => setPreviewMode('llamaindex')} className={`px-3 py-1.5 text-sm ${previewMode === 'llamaindex' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600'}`}>LlamaIndex Schema</button>
            </div>
          </div>
          <pre className="rounded-xl bg-slate-950 text-slate-100 text-xs leading-6 p-4 overflow-auto min-h-[640px] max-h-[640px]">{JSON.stringify(previewMode === 'export' ? workspace.data.export_json : previewMode === 'schema' ? workspace.data.extraction_schema : workspace.data.llamaindex_schema, null, 2)}</pre>
        </section>
      </div>

      <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">本体对象关系图</h2>
          <p className="text-sm text-gray-500 mt-1">图中节点是本体定义里的对象类型；边表示类型继承或关系类型约束，不展示雷达1、导弹目标1这类案例实例。</p>
        </div>
        {schemaGraph.nodes.length > 0 ? (
          <GraphView graph={schemaGraph} />
        ) : (
          <div className="rounded-lg border border-dashed border-gray-200 p-6 text-sm text-gray-500">当前本体还没有可展示的对象关系图。</div>
        )}
      </section>

      <OntologyNodeModal
        ontologyId={ontologyId}
        nodes={workspace.data.nodes}
        node={editingNode}
        open={nodeModal.open}
        initialType={nodeModal.initialType}
        initialParentId={nodeModal.initialParentId}
        onClose={() => setNodeModal({ open: false })}
      />
      <RuleModal ontologyId={ontologyId} rule={editingRule} open={ruleModal.open} onClose={() => setRuleModal({ open: false })} />
   </div>
  )
}
