import { api } from './client'
import type { AnalyzeResponse, Fact } from '../types/intel'

export async function analyze(ontologyId: string, rawText: string, facts: Fact[]) {
  const { data } = await api.post<AnalyzeResponse>(`/ontologies/${ontologyId}/analyze`, {
    raw_text: rawText,
    facts,
  })
  return data
}

export async function getCase(caseId: string) {
  const { data } = await api.get(`/cases/${caseId}`)
  return data
}
