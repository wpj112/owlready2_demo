import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createRelation, updateRelation } from '../api/ontologies'
import { Modal } from './Modal'
import type { Relation, Entity } from '../types/ontology'

interface Props {
  ontologyId: string
  relation?: Relation | null
  entities: Entity[]
  relationTypes: string[]
  open: boolean
  onClose: () => void
}

export function RelationModal({ ontologyId, relation, entities, relationTypes, open, onClose }: Props) {
  const qc = useQueryClient()
  const [sourceId, setSourceId] = useState('')
  const [targetId, setTargetId] = useState('')
  const [relationType, setRelationType] = useState('')
  const [propertiesText, setPropertiesText] = useState('{}')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setSourceId(relation?.source_entity_id ?? '')
    setTargetId(relation?.target_entity_id ?? '')
    setRelationType(relation?.relation_type ?? relationTypes[0] ?? '')
    setPropertiesText(JSON.stringify(relation?.properties_json ?? {}, null, 2))
    setError('')
  }, [open, relation, relationTypes])

  const mutation = useMutation({
    mutationFn: () => {
      let propertiesJson: Record<string, unknown>
      try {
        propertiesJson = JSON.parse(propertiesText || '{}')
      } catch {
        setError('关系属性 JSON 格式不正确')
        throw new Error('invalid json')
      }

      const payload = { source_entity_id: sourceId, relation_type: relationType, target_entity_id: targetId, properties_json: propertiesJson }
      return relation
        ? updateRelation(ontologyId, relation.id, payload)
        : createRelation(ontologyId, payload)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['relations', ontologyId] })
      qc.invalidateQueries({ queryKey: ['graph', ontologyId] })
      onClose()
    },
  })

  return (
    <Modal open={open} onClose={onClose} title={relation ? '编辑实例关系' : '新增实例关系'}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">源实例</label>
          <select value={sourceId} onChange={(e) => setSourceId(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            <option value="">选择实例...</option>
            {entities.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.type_name})</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">关系类型</label>
          <select value={relationType} onChange={(e) => setRelationType(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            <option value="">选择本体中的关系类型...</option>
            {relationTypes.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">目标实例</label>
          <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            <option value="">选择实例...</option>
            {entities.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.type_name})</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">关系属性 JSON</label>
          <textarea value={propertiesText} onChange={(e) => { setPropertiesText(e.target.value); setError('') }} rows={6} className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-xs focus:ring-2 focus:ring-blue-500 outline-none resize-y" />
          <p className="mt-1 text-xs text-gray-500">这里填写实例关系上的附加属性，比如时间、批次、置信度。</p>
          {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800">取消</button>
          <button onClick={() => mutation.mutate()} disabled={!sourceId || !targetId || !relationType || mutation.isPending} className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {mutation.isPending ? '保存中...' : '保存'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
