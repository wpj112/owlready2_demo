import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createEntity, updateEntity } from '../api/ontologies'
import { Modal } from './Modal'
import type { Entity } from '../types/ontology'

interface Props {
  ontologyId: string
  entity?: Entity | null
  open: boolean
  onClose: () => void
}

export function EntityModal({ ontologyId, entity, open, onClose }: Props) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [typeName, setTypeName] = useState('')
  const [description, setDescription] = useState('')

  useEffect(() => {
    if (open) {
      setName(entity?.name ?? '')
      setTypeName(entity?.type_name ?? '')
      setDescription(entity?.description ?? '')
    }
  }, [open, entity])

  const mutation = useMutation({
    mutationFn: () =>
      entity
        ? updateEntity(ontologyId, entity.id, { name, type_name: typeName, description, properties_json: {} })
        : createEntity(ontologyId, { name, type_name: typeName, description, properties_json: {} }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['entities', ontologyId] })
      onClose()
    },
  })

  return (
    <Modal open={open} onClose={onClose} title={entity ? '编辑实体' : '添加实体'}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">名称</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">类型</label>
          <input value={typeName} onChange={(e) => setTypeName(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-y" />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800">取消</button>
          <button onClick={() => mutation.mutate()} disabled={!name || !typeName || mutation.isPending} className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {mutation.isPending ? '保存中...' : '保存'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
