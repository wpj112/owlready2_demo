import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createNode, updateNode } from '../api/ontologies'
import { Modal } from './Modal'
import type { OntologyNode } from '../types/ontology'

interface Props {
  ontologyId: string
  nodes: OntologyNode[]
  node?: OntologyNode | null
  open: boolean
  initialType?: OntologyNode['node_type']
  initialParentId?: string | null
  onClose: () => void
}

const TYPE_LABELS: Record<OntologyNode['node_type'], string> = {
  entity_type: '实体类型',
  relation_type: '关系类型',
  attribute_type: '属性类型',
  action_type: '动作类型',
}

function defaultConfig(type: OntologyNode['node_type']) {
  if (type === 'entity_type') {
    return { aliases: [], patterns: [], attributes: [] }
  }
  if (type === 'relation_type') {
    return { aliases: [], patterns: [], source_type: '', target_type: '' }
  }
  if (type === 'attribute_type') {
    return { aliases: [], patterns: [], value_type: 'string', allowed_values: [] }
  }
  return { handler_hint: '', params: {} }
}

export function OntologyNodeModal({ ontologyId, nodes, node, open, initialType = 'entity_type', initialParentId = null, onClose }: Props) {
  const qc = useQueryClient()
  const [nodeType, setNodeType] = useState<OntologyNode['node_type']>(initialType)
  const [parentId, setParentId] = useState<string>('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [configJson, setConfigJson] = useState('{}')
  const [jsonError, setJsonError] = useState('')

  useEffect(() => {
    if (!open) return
    const type = node?.node_type ?? initialType
    setNodeType(type)
    setParentId(node?.parent_id ?? initialParentId ?? '')
    setName(node?.name ?? '')
    setDescription(node?.description ?? '')
    setConfigJson(JSON.stringify(node?.config_json ?? defaultConfig(type), null, 2))
    setJsonError('')
  }, [open, node, initialType, initialParentId])

  const parentOptions = useMemo(
    () => nodes.filter((item) => item.node_type === nodeType && item.id !== node?.id),
    [nodes, nodeType, node?.id],
  )

  const mutation = useMutation({
    mutationFn: async () => {
      let parsed: Record<string, unknown>
      try {
        parsed = JSON.parse(configJson)
      } catch {
        throw new Error('配置 JSON 格式错误')
      }
      const body = {
        parent_id: parentId || null,
        node_type: nodeType,
        name,
        description,
        config_json: parsed,
      }
      return node ? updateNode(ontologyId, node.id, body) : createNode(ontologyId, body)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workspace', ontologyId] })
      onClose()
    },
    onError: (err) => setJsonError(err instanceof Error ? err.message : '保存失败'),
  })

  return (
    <Modal open={open} onClose={onClose} title={node ? '编辑本体节点' : '新增本体节点'}>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">节点类型</label>
            <select value={nodeType} onChange={(e) => setNodeType(e.target.value as OntologyNode['node_type'])} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
              {Object.entries(TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">父节点</label>
            <select value={parentId} onChange={(e) => setParentId(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
              <option value="">作为顶层节点</option>
              {parentOptions.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">节点名称</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">节点配置 JSON</label>
          <textarea value={configJson} onChange={(e) => { setConfigJson(e.target.value); setJsonError('') }} rows={12} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-blue-500 outline-none resize-y" />
          {jsonError && <p className="text-xs text-red-600 mt-1">{jsonError}</p>}
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800">取消</button>
          <button onClick={() => mutation.mutate()} disabled={!name || mutation.isPending} className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {mutation.isPending ? '保存中...' : '保存'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
