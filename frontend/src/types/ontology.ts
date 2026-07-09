export interface Ontology {
  id: string
  name: string
  domain: string
  description?: string | null
  created_at: string
}

export interface Entity {
  id: string
  ontology_id: string
  name: string
  type_name: string
  description?: string | null
  properties_json: Record<string, unknown>
  created_at: string
}

export interface Relation {
  id: string
  ontology_id: string
  source_entity_id: string
  relation_type: string
  target_entity_id: string
  properties_json: Record<string, unknown>
  created_at: string
}

export interface Rule {
  id: string
  ontology_id: string
  name: string
  description?: string | null
  rule_text?: string | null
  rule_json: Record<string, unknown>
  priority: number
  enabled: boolean
  created_at: string
}

export interface Action {
  id: string
  ontology_id: string
  name: string
  description?: string | null
  handler_name: string
  config_json: Record<string, unknown>
  enabled: boolean
  created_at: string
}

export interface OntologyNode {
  id: string
  ontology_id: string
  parent_id?: string | null
  node_type: 'entity_type' | 'relation_type' | 'attribute_type' | 'action_type'
  name: string
  description?: string | null
  config_json: Record<string, unknown>
  created_at: string
}

export interface OntologyWorkspace {
  ontology: Ontology
  nodes: OntologyNode[]
  rules: Rule[]
  export_json: Record<string, unknown>
  extraction_schema: Record<string, unknown>
  llamaindex_schema: Record<string, unknown>
}
