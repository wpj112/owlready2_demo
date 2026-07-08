import { useEffect, useRef } from 'react'
import cytoscape from 'cytoscape'

export function GraphView({ graph }: { graph: { nodes: any[]; edges: any[] } }) {
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!ref.current) return
    const cy = cytoscape({
      container: ref.current,
      elements: [
        ...graph.nodes.map((node) => ({
          data: { id: node.id, label: node.label },
        })),
        ...graph.edges.map((edge) => ({
          data: { id: edge.id, source: edge.source, target: edge.target, label: edge.label },
        })),
      ],
      style: [
        { selector: 'node', style: { label: 'data(label)', 'background-color': '#2563eb', color: '#374151', 'font-size': 11, 'text-valign': 'bottom', 'text-margin-y': 4 } },
        { selector: 'edge', style: { label: 'data(label)', width: 2, 'curve-style': 'bezier', 'target-arrow-shape': 'triangle', 'line-color': '#9ca3af', 'target-arrow-color': '#9ca3af', 'font-size': 10, color: '#6b7280' } },
        { selector: ':selected', style: { 'background-color': '#7c3aed', 'line-color': '#7c3aed', 'target-arrow-color': '#7c3aed' } },
      ],
      layout: { name: 'cose', animate: false, nodeRepulsion: 8000 },
    })
    return () => cy.destroy()
  }, [graph])

  return (
    <div
      ref={ref}
      className="w-full rounded-lg border border-gray-200"
      style={{ height: 400 }}
    />
  )
}
