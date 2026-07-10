export type LlmProvider = 'openai' | 'ollama'

export interface LlmSetting {
  provider: LlmProvider
  model: string
  temperature: number
  base_url?: string | null
  api_key_configured: boolean
}

export interface LlmSettingUpdate {
  provider: LlmProvider
  model: string
  temperature: number
  base_url?: string | null
  api_key?: string | null
}
