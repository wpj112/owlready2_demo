export interface Fact {
  subject: string
  predicate: string
  value: unknown
  source: string
  confidence: number
}

export interface RuleExplanation {
  rule_name: string
  matched_conditions: Fact[]
  derived_facts: Fact[]
}

export interface ActionRun {
  action_name: string
  status: string
  output: Record<string, unknown>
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
}
