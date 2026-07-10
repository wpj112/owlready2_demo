import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getLlmSettings, updateLlmSettings } from '../api/llm'
import type { LlmProvider } from '../types/llm'

export function ModelSettingsPage() {
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['llm-settings'], queryFn: getLlmSettings })
  const [provider, setProvider] = useState<LlmProvider>('openai')
  const [model, setModel] = useState('gpt-4o-mini')
  const [temperature, setTemperature] = useState('0')
  const [baseUrl, setBaseUrl] = useState('http://ollama:11434')
  const [apiKey, setApiKey] = useState('')

  useEffect(() => {
    if (!data) {
      return
    }
    setProvider(data.provider)
    setModel(data.model)
    setTemperature(String(data.temperature))
    setBaseUrl(data.base_url || 'http://ollama:11434')
    setApiKey('')
  }, [data])

  const mutation = useMutation({
    mutationFn: () =>
      updateLlmSettings({
        provider,
        model,
        temperature: Number(temperature) || 0,
        base_url: provider === 'ollama' ? baseUrl : null,
        api_key: provider === 'openai' && apiKey.trim() ? apiKey.trim() : null,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['llm-settings'] })
      setApiKey('')
    },
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">模型设置</h1>
        <p className="text-sm text-gray-500 mt-1">配置情报抽取使用的大模型提供方、模型名称和连接参数。</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">模型提供方</label>
          <select
            value={provider}
            onChange={(event) => {
              const nextProvider = event.target.value as LlmProvider
              setProvider(nextProvider)
              if (nextProvider === 'openai' && model.startsWith('qwen')) {
                setModel('gpt-4o-mini')
              }
              if (nextProvider === 'ollama' && model.startsWith('gpt-4o')) {
                setModel('qwen2.5:7b')
              }
            }}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          >
            <option value="openai">OpenAI</option>
            <option value="ollama">Ollama</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">模型名称</label>
          <input
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder={provider === 'openai' ? 'gpt-4o-mini' : 'qwen2.5:7b'}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Temperature</label>
          <input
            type="number"
            min="0"
            max="2"
            step="0.1"
            value={temperature}
            onChange={(event) => setTemperature(event.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>

        {provider === 'openai' ? (
          <div className="space-y-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">OpenAI API Key</label>
              <input
                type="password"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder={data?.api_key_configured ? '已配置，留空则保持不变' : 'sk-...'}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              />
            </div>
            <p className="text-xs text-gray-500">当前状态：{data?.api_key_configured ? '已配置' : '未配置'}</p>
          </div>
        ) : (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Ollama Base URL</label>
            <input
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder="http://ollama:11434"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
            <p className="text-xs text-gray-500 mt-2">如果 Ollama 跑在宿主机，也可以改成 `http://host.docker.internal:11434`。</p>
          </div>
        )}

        <div className="rounded-lg bg-gray-50 border border-gray-200 p-4 text-sm text-gray-600 space-y-1">
          <p>当前生效配置：</p>
          <p>提供方：{data?.provider || provider}</p>
          <p>模型：{data?.model || model}</p>
          <p>温度：{String(data?.temperature ?? temperature)}</p>
          {data?.provider === 'ollama' ? <p>Base URL：{data?.base_url || '未设置'}</p> : null}
        </div>

        <div>
          <button
            type="button"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || !model.trim() || (provider === 'ollama' && !baseUrl.trim())}
            className="inline-flex items-center px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
          >
            {mutation.isPending ? '保存中...' : '保存配置'}
          </button>
        </div>
      </div>

      {mutation.isError && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          {mutation.error instanceof Error ? mutation.error.message : '保存失败'}
        </div>
      )}

      {mutation.isSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-sm text-emerald-700">
          模型配置已更新，后续 LlamaIndex 抽取会直接使用这套设置。
        </div>
      )}
    </div>
  )
}
