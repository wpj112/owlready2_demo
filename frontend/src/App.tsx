import { Link, Route, Routes } from 'react-router-dom'
import { CaseDetailPage } from './pages/CaseDetailPage'
import { CaseListPage } from './pages/CaseListPage'
import { ModelSettingsPage } from './pages/ModelSettingsPage'
import { OntologyDetailPage } from './pages/OntologyDetailPage'
import { OntologyListPage } from './pages/OntologyListPage'

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8 h-14">
            <Link to="/" className="text-lg font-bold text-blue-600 hover:text-blue-700 whitespace-nowrap">
              本体推理演示系统
            </Link>
            <nav className="flex gap-6">
              <Link to="/" className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">
                本体列表
              </Link>
              <Link to="/cases" className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">
                持续案例
              </Link>
              <Link to="/settings/models" className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">
                模型设置
              </Link>
            </nav>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Routes>
          <Route path="/" element={<OntologyListPage />} />
          <Route path="/ontologies/:ontologyId" element={<OntologyDetailPage />} />
          <Route path="/cases" element={<CaseListPage />} />
          <Route path="/analyze" element={<CaseListPage />} />
          <Route path="/cases/:caseId" element={<CaseDetailPage />} />
          <Route path="/settings/models" element={<ModelSettingsPage />} />
        </Routes>
      </main>
    </div>
  )
}
