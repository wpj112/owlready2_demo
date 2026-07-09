import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createOntology } from '../api/ontologies'
import { Modal } from './Modal'

interface Props {
  open: boolean
  onClose: () => void
}

export function OntologyModal({ open, onClose }: Props) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [domain, setDomain] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setName('')
    setDomain('')
    setDescription('')
    setError('')
  }, [open])

  const mutation = useMutation({
    mutationFn: () => createOntology({ name, domain, description }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ontologies'] })
      onClose()
    },
    onError: (err) => setError(err instanceof Error ? err.message : '创建失败'),
  })

  return (
    <Modal open={open} onClose={onClose} title="新增本体">
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">本体名称</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">领域</label>
          <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="例如：军事、风控、舆情" className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-y" />
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800">取消</button>
          <button onClick={() => mutation.mutate()} disabled={!name || !domain || mutation.isPending} className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {mutation.isPending ? '创建中...' : '创建本体'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
