export interface Fact {
  subject: string
  predicate: string
  value: unknown
  source: string
  confidence: number
}

export interface ConditionEvaluation {
  subject: string
  predicate: string
  operator: string
  expected: unknown
  matched: boolean
  matched_fact?: Fact | null
  checked_facts: Fact[]
}

export interface RuleExplanation {
  rule_name: string
  match_mode: string
  condition_evaluations: ConditionEvaluation[]
  matched_conditions: Fact[]
  derived_facts: Fact[]
  triggered_actions: string[]
}

export interface ActionRun {
  action_name: string
  status: string
  output: Record<string, unknown>
}

export interface ExtractionInfo {
  mode: string
  provider: string
  model?: string | null
  fallback_used: boolean
  raw_result?: Record<string, unknown> | null
  error?: string | null
}

export interface AnalyzeResponse {
  case_id: string
  created_at: string
  input_facts: Fact[]
  context_facts: Fact[]
  fired_rules: string[]
  rule_explanations: RuleExplanation[]
  derived_facts: Fact[]
  triggered_actions: string[]
  action_runs: ActionRun[]
  summary: Record<string, unknown>
  extraction: ExtractionInfo
}
