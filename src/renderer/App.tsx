import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Root, Shell } from './Shell'
import { ExamScreen } from './exam/ExamScreen'
import { FullResults } from './screens/FullExam/FullResults'
import { NextSection } from './screens/FullExam/NextSection'
import { Home } from './screens/Home/Home'
import { Library } from './screens/Library/Library'
import { History } from './screens/History/History'
import { Results } from './screens/Results/Results'
import { Settings } from './screens/Settings/Settings'
import { TestDetail } from './screens/TestDetail/TestDetail'

function App(): React.JSX.Element {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Root />}>
          <Route element={<Shell />}>
            <Route index element={<Home />} />
            <Route path="library" element={<Library />} />
            <Route path="tests/:id" element={<TestDetail />} />
            <Route path="history" element={<History />} />
            <Route path="results" element={<Navigate to="/history" replace />} />
            <Route path="results/:attemptId" element={<Results />} />
            <Route path="full/:fullExamId/results" element={<FullResults />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="session/:attemptId" element={<ExamScreen />} />
          <Route path="full/:fullExamId" element={<NextSection />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}

export default App
