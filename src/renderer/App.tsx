import { HashRouter, Route, Routes } from 'react-router-dom'
import { Root, Shell } from './Shell'
import { Home } from './screens/Home/Home'
import { Library } from './screens/Library/Library'
import { Settings } from './screens/Settings/Settings'
import { TestDetail } from './screens/TestDetail/TestDetail'
import { Placeholder } from './screens/placeholder/Placeholder'
import { strings } from './strings'

function App(): React.JSX.Element {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Root />}>
          <Route element={<Shell />}>
            <Route index element={<Home />} />
            <Route path="library" element={<Library />} />
            <Route path="tests/:id" element={<TestDetail />} />
            <Route
              path="results/:attemptId"
              element={<Placeholder title={strings.placeholder.results} />}
            />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route
            path="session/:attemptId"
            element={<Placeholder title={strings.placeholder.session} />}
          />
        </Route>
      </Routes>
    </HashRouter>
  )
}

export default App
