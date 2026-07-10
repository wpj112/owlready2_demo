import { api } from './client'
import type { AppendEventResponse, CaseDetail, CaseSummary } from '../types/case'
import type { CaseGraph } from '../types/case_graph'
import type { Fact } from '../types/intel'

export async function listCases() {
  const { data } = await api.get<CaseSummary[]>('/cases')
  return data
}

export async function createCase(body: { ontology_id: string; name: string }) {
  const { data } = await api.post<CaseSummary>('/cases', body)
  return data
}

export async function deleteCase(caseId: string) {
  const { data } = await api.delete<{ status: string; id: string }>(`/cases/${caseId}`)
  return data
}

export async function getCaseDetail(caseId: string) {
  const { data } = await api.get<CaseDetail>(`/cases/${caseId}`)
  return data
}

export async function getCaseGraph(caseId: string, eventId?: string) {
  const { data } = await api.get<CaseGraph>(`/cases/${caseId}/graph`, {
    params: eventId ? { event_id: eventId } : undefined,
  })
  return data
}

export async function appendCaseEvent(
  caseId: string,
  body: { raw_text: string; facts?: Fact[]; extraction_mode: 'auto' | 'rule_based' | 'llamaindex' },
) {
  const { data } = await api.post<AppendEventResponse>(`/cases/${caseId}/events/analyze`, body)
  return data
}
