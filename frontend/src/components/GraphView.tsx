import { useEffect, useRef } from 'react'
import cytoscape from 'cytoscape'

const nodeColors: Record<string, string> = {
  stable: '#2563eb',
  added: '#16a34a',
  updated: '#d97706',
  removed: '#dc2626',
}

const edgeColors: Record<string, string> = {
  stable: '#9ca3af',
  added: '#16a34a',
  updated: '#d97706',
  removed: '#dc2626',
}

export function GraphView({ graph }: { graph: { nodes: any[]; edges: any[] } }) {
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!ref.current) return
    const cy = cytoscape({
      container: ref.current,
      elements: [
        ...graph.nodes.map((node) => ({
          data: {
            id: node.id,
            label: node.label,
            type_name: node.type_name,
            change_type: node.change_type || 'stable',
            detail: Object.entries(node.properties_json || {})
              .filter(([key]) => !key.startsWith('_'))
              .map(([key, value]) => `${key}: ${String(value)}`)
              .join('\n'),
          },
        })),
        ...graph.edges.map((edge) => ({
          data: {
            id: edge.id,
            source: edge.source,
            target: edge.target,
            label: edge.label,
            change_type: edge.change_type || 'stable',
          },
        })),
      ],
      style: [
        {
          selector: 'node',
          style: {
            label: 'data(label)',
            'background-color': (ele: any) => nodeColors[ele.data('change_type')] || nodeColors.stable,
            color: '#1f2937',
            'font-size': 11,
            'text-valign': 'bottom',
            'text-margin-y': 4,
            width: 42,
            height: 42,
            'border-width': 2,
            'border-color': '#ffffff',
          },
        },
        {
          selector: 'edge',
          style: {
            label: 'data(label)',
            width: (ele: any) => (ele.data('change_type') === 'updated' ? 3 : 2),
            'curve-style': 'bezier',
            'target-arrow-shape': 'triangle',
            'line-color': (ele: any) => edgeColors[ele.data('change_type')] || edgeColors.stable,
            'target-arrow-color': (ele: any) => edgeColors[ele.data('change_type')] || edgeColors.stable,
            'font-size': 10,
            color: '#6b7280',
            'line-style': (ele: any) => (ele.data('change_type') === 'removed' ? 'dashed' : 'solid'),
            opacity: (ele: any) => (ele.data('change_type') === 'removed' ? 0.6 : 1),
          },
        },
        {
          selector: 'node[change_type = "removed"]',
          style: {
            opacity: 0.6,
            'border-style': 'dashed',
          },
        },
        {
          selector: ':selected',
          style: {
            'background-color': '#7c3aed',
            'line-color': '#7c3aed',
            'target-arrow-color': '#7c3aed',
          },
        },
      ],
      layout: { name: 'cose', animate: false, nodeRepulsion: 8000, idealEdgeLength: 140 },
    })

    return () => cy.destroy()
  }, [graph])

  return (
    <div
      ref={ref}
      className="w-full rounded-lg border border-gray-200 bg-white"
      style={{ height: 440 }}
    />
  )
}
