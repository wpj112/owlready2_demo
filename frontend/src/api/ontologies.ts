import { api } from './client'
import type { Action, Entity, Ontology, OntologyNode, OntologyWorkspace, Relation, Rule } from '../types/ontology'
import type { CaseGraph } from '../types/case_graph'

export async function listOntologies() {
  const { data } = await api.get<Ontology[]>('/ontologies')
  return data
}

export async function createOntology(body: { name: string; domain: string; description?: string }) {
  const { data } = await api.post<Ontology>('/ontologies', body)
  return data
}

export async function seedDemo() {
  const { data } = await api.post<{ ontology_id: string }>('/seed/demo-military')
  return data
}

export async function getOntology(ontologyId: string) {
  const { data } = await api.get<Ontology>(`/ontologies/${ontologyId}`)
  return data
}

export async function getWorkspace(ontologyId: string) {
  const { data } = await api.get<OntologyWorkspace>(`/ontologies/${ontologyId}/workspace`)
  return data
}

export async function createNode(ontologyId: string, body: { parent_id?: string | null; node_type: OntologyNode['node_type']; name: string; description?: string; config_json: Record<string, unknown> }) {
  const { data } = await api.post<OntologyNode>(`/ontologies/${ontologyId}/nodes`, body)
  return data
}

export async function updateNode(ontologyId: string, nodeId: string, body: { parent_id?: string | null; node_type: OntologyNode['node_type']; name: string; description?: string; config_json: Record<string, unknown> }) {
  const { data } = await api.put<OntologyNode>(`/ontologies/${ontologyId}/nodes/${nodeId}`, body)
  return data
}

export async function deleteNode(ontologyId: string, nodeId: string) {
  const { data } = await api.delete(`/ontologies/${ontologyId}/nodes/${nodeId}`)
  return data
}

export async function listEntities(ontologyId: string) {
  const { data } = await api.get<Entity[]>(`/ontologies/${ontologyId}/entities`)
  return data
}

export async function createEntity(ontologyId: string, body: { name: string; type_name: string; description?: string; properties_json: Record<string, unknown> }) {
  const { data } = await api.post<Entity>(`/ontologies/${ontologyId}/entities`, body)
  return data
}

export async function updateEntity(ontologyId: string, entityId: string, body: { name: string; type_name: string; description?: string; properties_json: Record<string, unknown> }) {
  const { data } = await api.put<Entity>(`/ontologies/${ontologyId}/entities/${entityId}`, body)
  return data
}

export async function deleteEntity(ontologyId: string, entityId: string) {
  const { data } = await api.delete(`/ontologies/${ontologyId}/entities/${entityId}`)
  return data
}

export async function listRelations(ontologyId: string) {
  const { data } = await api.get<Relation[]>(`/ontologies/${ontologyId}/relations`)
  return data
}

export async function createRelation(ontologyId: string, body: { source_entity_id: string; relation_type: string; target_entity_id: string; properties_json: Record<string, unknown> }) {
  const { data } = await api.post<Relation>(`/ontologies/${ontologyId}/relations`, body)
  return data
}

export async function updateRelation(ontologyId: string, relationId: string, body: { source_entity_id: string; relation_type: string; target_entity_id: string; properties_json: Record<string, unknown> }) {
  const { data } = await api.put<Relation>(`/ontologies/${ontologyId}/relations/${relationId}`, body)
  return data
}

export async function deleteRelation(ontologyId: string, relationId: string) {
  const { data } = await api.delete(`/ontologies/${ontologyId}/relations/${relationId}`)
  return data
}

export async function listRules(ontologyId: string) {
  const { data } = await api.get<Rule[]>(`/ontologies/${ontologyId}/rules`)
  return data
}

export async function validateRule(ontologyId: string, body: { name: string; description?: string; rule_text?: string; rule_json: Record<string, unknown>; priority: number; enabled: boolean }) {
  const { data } = await api.post(`/ontologies/${ontologyId}/rules/validate`, body)
  return data
}

export async function createRule(ontologyId: string, body: { name: string; description?: string; rule_text?: string; rule_json: Record<string, unknown>; priority: number; enabled: boolean }) {
  const { data } = await api.post<Rule>(`/ontologies/${ontologyId}/rules`, body)
  return data
}

export async function updateRule(ontologyId: string, ruleId: string, body: { name: string; description?: string; rule_text?: string; rule_json: Record<string, unknown>; priority: number; enabled: boolean }) {
  const { data } = await api.put<Rule>(`/ontologies/${ontologyId}/rules/${ruleId}`, body)
  return data
}

export async function deleteRule(ontologyId: string, ruleId: string) {
  const { data } = await api.delete(`/ontologies/${ontologyId}/rules/${ruleId}`)
  return data
}

export async function listActions(ontologyId: string) {
  const { data } = await api.get<Action[]>(`/ontologies/${ontologyId}/actions`)
  return data
}

export async function createAction(ontologyId: string, body: { name: string; description?: string; handler_name: string; config_json: Record<string, unknown>; enabled: boolean }) {
  const { data } = await api.post<Action>(`/ontologies/${ontologyId}/actions`, body)
  return data
}

export async function updateAction(ontologyId: string, actionId: string, body: { name: string; description?: string; handler_name: string; config_json: Record<string, unknown>; enabled: boolean }) {
  const { data } = await api.put<Action>(`/ontologies/${ontologyId}/actions/${actionId}`, body)
  return data
}

export async function deleteAction(ontologyId: string, actionId: string) {
  const { data } = await api.delete(`/ontologies/${ontologyId}/actions/${actionId}`)
  return data
}

export async function getGraph(ontologyId: string) {
  const { data } = await api.get<CaseGraph>(`/ontologies/${ontologyId}/graph`)
  return data
}
