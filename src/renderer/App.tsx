import { HashRouter, Route, Routes } from 'react-router-dom'
import { Root, Shell } from './Shell'
import { ExamScreen } from './exam/ExamScreen'
import { Home } from './screens/Home/Home'
import { Library } from './screens/Library/Library'
import { Results } from './screens/Results/Results'
import { ResultsList } from './screens/Results/ResultsList'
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
            <Route path="results" element={<ResultsList />} />
            <Route path="results/:attemptId" element={<Results />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="session/:attemptId" element={<ExamScreen />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}

export default App
