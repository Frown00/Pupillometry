import { MemoryRouter as Router, Routes as RouterRoutes, Route } from 'react-router-dom';
import './App.css';
import StartingPage from './components/pages/Starting';
import { Routes } from './routes';
import Study from './components/pages/Study';
import NewStudy from './components/pages/form/NewStudy';
import NewGroup from './components/pages/form/NewGroup';
import Group from './components/pages/Group';
import Respondent from './components/pages/Respondent';
import About from './components/pages/About';
import Config from './components/pages/Config';
import Test from './components/pages/Test';
import AddRespondent from './components/pages/form/AddRespondent';
import Export from './components/pages/form/Export';

export default function App() {
  return (
    <Router>
      <RouterRoutes>
        <Route path={Routes.Starting} element={<StartingPage />} />
        <Route path={Routes.Study()} element={<Study />} />
        <Route path={Routes.NewStudy} element={<NewStudy />} />
        <Route path={Routes.Group()} element={<Group />} />
        <Route path={Routes.NewGroup()} element={<NewGroup />} />
        <Route path={Routes.Respondent()} element={<Respondent />} />
        <Route path={Routes.AddRespondent()} element={<AddRespondent />} />
        <Route path={Routes.Export()} element={<Export />} />
        <Route path={Routes.Config} element={<Config />} />
        <Route path={Routes.Test} element={<Test />} />
        <Route path={Routes.About} element={<About />} />
      </RouterRoutes>
    </Router>
  );
}
