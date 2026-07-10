import { api } from './client'
import type { LlmSetting, LlmSettingUpdate } from '../types/llm'

export async function getLlmSettings() {
  const { data } = await api.get<LlmSetting>('/llm-settings')
  return data
}

export async function updateLlmSettings(payload: LlmSettingUpdate) {
  const { data } = await api.put<LlmSetting>('/llm-settings', payload)
  return data
}
