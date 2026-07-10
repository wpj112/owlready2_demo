import type { ActionRun, ExtractionInfo, Fact, RuleExplanation } from './intel'

export interface CaseSummary {
  id: string
  ontology_id: string
  ontology_name: string
  name: string
  status: string
  threat_level: string
  event_count: number
  created_at: string
  updated_at: string
}

export interface StateMetric {
  key: string
  label: string
  value: string
}

export interface StateFactUpdate {
  before: Fact
  after: Fact
}

export interface StatePatch {
  added: Fact[]
  updated: StateFactUpdate[]
  removed: Fact[]
}

export interface CaseEvent {
  id: string
  raw_text: string
  extraction_mode: string
  extraction: ExtractionInfo
  input_facts: Fact[]
  context_facts: Fact[]
  derived_facts: Fact[]
  fired_rules: string[]
  rule_explanations: RuleExplanation[]
  triggered_actions: string[]
  action_runs: ActionRun[]
  state_patch: StatePatch
  summary: Record<string, unknown>
  created_at: string
}


export interface CaseEntity {
  id: string
  name: string
  type_name: string
  properties_json: Record<string, unknown>
  source: string
  confidence: number
  status: string
  created_at: string
  updated_at: string
}

export interface CaseRelation {
  id: string
  source_entity_id: string
  source_entity_name: string
  relation_type: string
  target_entity_id: string
  target_entity_name: string
  properties_json: Record<string, unknown>
  source: string
  confidence: number
  status: string
  created_at: string
  updated_at: string
}

export interface CaseDetail {
  id: string
  ontology_id: string
  ontology_name: string
  name: string
  status: string
  summary: Record<string, unknown>
  metrics: StateMetric[]
  current_state: Fact[]
  case_entities: CaseEntity[]
  case_relations: CaseRelation[]
  events: CaseEvent[]
  created_at: string
  updated_at: string
}

export interface AppendEventResponse {
  case_id: string
  event: CaseEvent
  current_state: Fact[]
  case_entities: CaseEntity[]
  case_relations: CaseRelation[]
  metrics: StateMetric[]
  summary: Record<string, unknown>
}
