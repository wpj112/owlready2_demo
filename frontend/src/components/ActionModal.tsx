import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createAction, updateAction } from '../api/ontologies'
import { Modal } from './Modal'
import type { Action } from '../types/ontology'

interface Props {
  ontologyId: string
  action?: Action | null
  open: boolean
  onClose: () => void
}

export function ActionModal({ ontologyId, action, open, onClose }: Props) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [handlerName, setHandlerName] = useState('')
  const [enabled, setEnabled] = useState(true)

  useEffect(() => {
    if (open) {
      setName(action?.name ?? '')
      setDescription(action?.description ?? '')
      setHandlerName(action?.handler_name ?? '')
      setEnabled(action?.enabled ?? true)
    }
  }, [open, action])

  const mutation = useMutation({
    mutationFn: () =>
      action
        ? updateAction(ontologyId, action.id, { name, description, handler_name: handlerName, config_json: {}, enabled })
        : createAction(ontologyId, { name, description, handler_name: handlerName, config_json: {}, enabled }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['actions', ontologyId] })
      onClose()
    },
  })

  return (
    <Modal open={open} onClose={onClose} title={action ? '编辑动作' : '添加动作'}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">动作名称</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">处理器</label>
          <input value={handlerName} onChange={(e) => setHandlerName(e.target.value)} placeholder="handler_function_name" className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
        </div>
        <div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
            <span className="text-sm text-gray-700">启用</span>
          </label>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800">取消</button>
          <button onClick={() => mutation.mutate()} disabled={!name || !handlerName || mutation.isPending} className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {mutation.isPending ? '保存中...' : '保存'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
