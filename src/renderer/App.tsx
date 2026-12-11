import { HashRouter, Route, Routes } from 'react-router-dom'
import { Root, Shell } from './Shell'
import { Home } from './screens/Home/Home'
import { Placeholder } from './screens/placeholder/Placeholder'
import { strings } from './strings'

function App(): React.JSX.Element {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Root />}>
          <Route element={<Shell />}>
            <Route index element={<Home />} />
            <Route path="library" element={<Placeholder title={strings.placeholder.library} />} />
            <Route
              path="tests/:id"
              element={<Placeholder title={strings.placeholder.testDetail} />}
            />
            <Route
              path="results/:attemptId"
              element={<Placeholder title={strings.placeholder.results} />}
            />
            <Route path="settings" element={<Placeholder title={strings.placeholder.settings} />} />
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
