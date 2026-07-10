export interface CaseGraphNode {
  id: string
  label: string
  type_name: string
  properties_json: Record<string, unknown>
  change_type: 'stable' | 'added' | 'updated' | 'removed' | string
}

export interface CaseGraphEdge {
  id: string
  source: string
  target: string
  label: string
  change_type: 'stable' | 'added' | 'updated' | 'removed' | string
}

export interface CaseGraph {
  nodes: CaseGraphNode[]
  edges: CaseGraphEdge[]
}
