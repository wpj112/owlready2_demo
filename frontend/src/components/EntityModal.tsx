import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createEntity, updateEntity } from '../api/ontologies'
import { Modal } from './Modal'
import type { Entity } from '../types/ontology'

interface Props {
  ontologyId: string
  entity?: Entity | null
  entityTypes: string[]
  open: boolean
  onClose: () => void
}

export function EntityModal({ ontologyId, entity, entityTypes, open, onClose }: Props) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [typeName, setTypeName] = useState('')
  const [description, setDescription] = useState('')
  const [propertiesText, setPropertiesText] = useState('{}')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setName(entity?.name ?? '')
    setTypeName(entity?.type_name ?? entityTypes[0] ?? '')
    setDescription(entity?.description ?? '')
    setPropertiesText(JSON.stringify(entity?.properties_json ?? {}, null, 2))
    setError('')
  }, [open, entity, entityTypes])

  const mutation = useMutation({
    mutationFn: () => {
      let propertiesJson: Record<string, unknown>
      try {
        propertiesJson = JSON.parse(propertiesText || '{}')
      } catch {
        setError('属性 JSON 格式不正确')
        throw new Error('invalid json')
      }

      const payload = { name, type_name: typeName, description, properties_json: propertiesJson }
      return entity
        ? updateEntity(ontologyId, entity.id, payload)
        : createEntity(ontologyId, payload)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['entities', ontologyId] })
      qc.invalidateQueries({ queryKey: ['relations', ontologyId] })
      qc.invalidateQueries({ queryKey: ['graph', ontologyId] })
      onClose()
    },
  })

  return (
    <Modal open={open} onClose={onClose} title={entity ? '编辑实例实体' : '新增实例实体'}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">实例名称</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">实例类型</label>
          <select value={typeName} onChange={(e) => setTypeName(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            <option value="">选择本体中的实体类型...</option>
            {entityTypes.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-y" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">属性 JSON</label>
          <textarea value={propertiesText} onChange={(e) => { setPropertiesText(e.target.value); setError('') }} rows={8} className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-xs focus:ring-2 focus:ring-blue-500 outline-none resize-y" />
          <p className="mt-1 text-xs text-gray-500">这里填写实例属性，不是本体属性定义。比如 `status`、`max_track_capacity`。</p>
          {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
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
