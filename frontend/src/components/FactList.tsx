import type { Fact } from '../types/intel'

export function FactList({ title, facts }: { title: string; facts: Fact[] }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h3 className="text-sm font-semibold text-gray-900 mb-3">{title}</h3>
      {facts.length === 0 ? (
        <p className="text-sm text-gray-400">无事实</p>
      ) : (
        <ul className="space-y-1.5">
          {facts.map((fact, index) => (
            <li key={`${fact.subject}-${fact.predicate}-${index}`} className="text-xs font-mono text-gray-700 bg-gray-50 rounded px-2 py-1.5">
              <span className="text-blue-600">{fact.subject}</span>
              <span className="text-gray-400 mx-1">/</span>
              <span className="text-green-600">{fact.predicate}</span>
              <span className="text-gray-400 mx-1">/</span>
              <span className="text-gray-900">{String(fact.value)}</span>
              <span className="text-gray-400 ml-2">({fact.source})</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
