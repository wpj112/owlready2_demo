import { useState, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createRelation, listEntities, updateRelation } from '../api/ontologies'
import { Modal } from './Modal'
import type { Relation, Entity } from '../types/ontology'

interface Props {
  ontologyId: string
  relation?: Relation | null
  open: boolean
  onClose: () => void
}

export function RelationModal({ ontologyId, relation, open, onClose }: Props) {
  const qc = useQueryClient()
  const { data: entities } = useQuery({ queryKey: ['entities', ontologyId], queryFn: () => listEntities(ontologyId), enabled: open })
  const [sourceId, setSourceId] = useState('')
  const [targetId, setTargetId] = useState('')
  const [relationType, setRelationType] = useState('')

  useEffect(() => {
    if (open) {
      setSourceId(relation?.source_entity_id ?? '')
      setTargetId(relation?.target_entity_id ?? '')
      setRelationType(relation?.relation_type ?? '')
    }
  }, [open, relation])

  const mutation = useMutation({
    mutationFn: () =>
      relation
        ? updateRelation(ontologyId, relation.id, { source_entity_id: sourceId, relation_type: relationType, target_entity_id: targetId, properties_json: {} })
        : createRelation(ontologyId, { source_entity_id: sourceId, relation_type: relationType, target_entity_id: targetId, properties_json: {} }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['relations', ontologyId] })
      qc.invalidateQueries({ queryKey: ['graph', ontologyId] })
      onClose()
    },
  })

  return (
    <Modal open={open} onClose={onClose} title={relation ? '编辑关系' : '添加关系'}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">源实体</label>
          <select value={sourceId} onChange={(e) => setSourceId(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            <option value="">选择实体...</option>
            {(entities ?? []).map((e: Entity) => <option key={e.id} value={e.id}>{e.name} ({e.type_name})</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">关系类型</label>
          <input value={relationType} onChange={(e) => setRelationType(e.target.value)} placeholder="例如: equip, locatedIn" className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">目标实体</label>
          <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            <option value="">选择实体...</option>
            {(entities ?? []).map((e: Entity) => <option key={e.id} value={e.id}>{e.name} ({e.type_name})</option>)}
          </select>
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
