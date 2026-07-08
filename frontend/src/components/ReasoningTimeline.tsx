import type { ActionRun, AnalyzeResponse } from '../types/intel'

function ActionRuns({ runs }: { runs: ActionRun[] }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h3 className="text-sm font-semibold text-gray-900 mb-3">动作执行</h3>
      {runs.length === 0 ? (
        <p className="text-sm text-gray-400">无动作执行</p>
      ) : (
        <ul className="space-y-2">
          {runs.map((run) => (
            <li key={`${run.action_name}-${run.status}`} className="flex items-center gap-2 text-sm bg-gray-50 rounded-lg px-3 py-2">
              <span className={`w-2 h-2 rounded-full ${run.status === 'success' ? 'bg-green-500' : run.status === 'failed' ? 'bg-red-500' : 'bg-yellow-500'}`} />
              <span className="font-medium text-gray-700">{run.action_name}</span>
              <span className={`text-xs px-1.5 py-0.5 rounded ${
                run.status === 'success' ? 'bg-green-100 text-green-700' :
                run.status === 'failed' ? 'bg-red-100 text-red-700' :
                'bg-yellow-100 text-yellow-700'
              }`}>
                {run.status}
              </span>
              {run.output?.message ? <span className="text-gray-500 text-xs ml-auto">{String(run.output.message)}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function RuleExplanations({ result }: { result: AnalyzeResponse }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h3 className="text-sm font-semibold text-gray-900 mb-3">规则说明</h3>
      {result.rule_explanations.length === 0 ? (
        <p className="text-sm text-gray-400">无规则说明</p>
      ) : (
        <div className="space-y-3">
          {result.rule_explanations.map((item) => (
            <div key={item.rule_name} className="border border-gray-100 rounded-lg p-3">
              <div className="font-medium text-sm text-gray-900 mb-2">{item.rule_name}</div>

              <div className="text-xs text-gray-500 mb-1">匹配条件：</div>
              <ul className="space-y-1 mb-2">
                {item.matched_conditions.map((fact, index) => (
                  <li key={`${item.rule_name}-match-${index}`} className="text-xs font-mono text-gray-700 bg-blue-50 rounded px-2 py-1">
                    <span className="text-blue-600">{fact.subject}</span>
                    <span className="text-gray-400 mx-1">/</span>
                    <span className="text-green-600">{fact.predicate}</span>
                    <span className="text-gray-400 mx-1">/</span>
                    <span className="text-gray-900">{String(fact.value)}</span>
                  </li>
                ))}
              </ul>

              <div className="text-xs text-gray-500 mb-1">推演事实：</div>
              {item.derived_facts.length === 0 ? (
                <p className="text-xs text-gray-400">本轮无新事实</p>
              ) : (
                <ul className="space-y-1">
                  {item.derived_facts.map((fact, index) => (
                    <li key={`${item.rule_name}-derived-${index}`} className="text-xs font-mono text-gray-700 bg-purple-50 rounded px-2 py-1">
                      <span className="text-blue-600">{fact.subject}</span>
                      <span className="text-gray-400 mx-1">/</span>
                      <span className="text-green-600">{fact.predicate}</span>
                      <span className="text-gray-400 mx-1">/</span>
                      <span className="text-gray-900">{String(fact.value)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function ReasoningTimeline({ result }: { result: AnalyzeResponse }) {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">触发的规则</h3>
        {result.fired_rules.length === 0 ? (
          <p className="text-sm text-gray-400">无规则触发</p>
        ) : (
          <ol className="space-y-1.5">
            {result.fired_rules.map((rule) => (
              <li key={rule} className="text-sm text-gray-700 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 text-xs flex items-center justify-center font-medium">
                  {result.fired_rules.indexOf(rule) + 1}
                </span>
                {rule}
              </li>
            ))}
          </ol>
        )}
      </div>

      <RuleExplanations result={result} />

      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">总结</h3>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">威胁等级：</span>
            <span className={`text-sm font-medium px-2 py-0.5 rounded ${
              String(result.summary.threat_level ?? '') === 'high' ? 'bg-red-50 text-red-700' :
              String(result.summary.threat_level ?? '') === 'medium' ? 'bg-yellow-50 text-yellow-700' :
              String(result.summary.threat_level ?? '') === 'low' ? 'bg-green-50 text-green-700' :
              'bg-gray-100 text-gray-600'
            }`}>
              {String(result.summary.threat_level ?? 'unknown')}
            </span>
          </div>
          <div className="text-sm text-gray-500">
            触发动作：<span className="text-gray-700">{result.triggered_actions.join('、') || '无'}</span>
          </div>
        </div>
      </div>

      <ActionRuns runs={result.action_runs} />
    </div>
  )
}
