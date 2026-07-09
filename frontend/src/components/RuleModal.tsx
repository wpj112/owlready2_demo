import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createRule, updateRule } from '../api/ontologies'
import { Modal } from './Modal'
import type { Rule } from '../types/ontology'

interface Props {
  ontologyId: string
  rule?: Rule | null
  open: boolean
  onClose: () => void
}

const defaultRuleJson = JSON.stringify({
  when: { all: [{ subject: '', predicate: '', op: '==', value: '' }] },
  then: { derive_facts: [{ subject: '', predicate: '', value: '' }], trigger_actions: [] },
}, null, 2)

export function RuleModal({ ontologyId, rule, open, onClose }: Props) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [ruleJson, setRuleJson] = useState(defaultRuleJson)
  const [priority, setPriority] = useState(10)
  const [enabled, setEnabled] = useState(true)
  const [jsonError, setJsonError] = useState('')

  useEffect(() => {
    if (open) {
      setName(rule?.name ?? '')
      setDescription(rule?.description ?? '')
      setRuleJson(rule ? JSON.stringify(rule.rule_json, null, 2) : defaultRuleJson)
      setPriority(rule?.priority ?? 10)
      setEnabled(rule?.enabled ?? true)
      setJsonError('')
    }
  }, [open, rule])

  const mutation = useMutation({
    mutationFn: () => {
      let parsed: Record<string, unknown>
      try { parsed = JSON.parse(ruleJson) } catch { throw new Error('JSON 格式错误') }
      return rule
        ? updateRule(ontologyId, rule.id, { name, description, rule_json: parsed, priority, enabled })
        : createRule(ontologyId, { name, description, rule_json: parsed, priority, enabled })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rules', ontologyId] })
      qc.invalidateQueries({ queryKey: ['workspace', ontologyId] })
      onClose()
    },
    onError: (err) => setJsonError(err instanceof Error ? err.message : '保存失败'),
  })

  return (
    <Modal open={open} onClose={onClose} title={rule ? '编辑规则' : '添加规则'}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">规则名称</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
        </div>
        <div className="flex gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">优先级</label>
            <input type="number" value={priority} onChange={(e) => setPriority(Number(e.target.value))} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
          <div className="flex items-end pb-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
              <span className="text-sm text-gray-700">启用</span>
            </label>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">规则 JSON</label>
          <textarea
            value={ruleJson}
            onChange={(e) => { setRuleJson(e.target.value); setJsonError('') }}
            rows={12}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-blue-500 outline-none resize-y"
          />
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
