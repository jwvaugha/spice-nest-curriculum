import { Routes, Route } from 'react-router-dom';
import Box from '@mui/material/Box';
import GlobalHeader from './components/GlobalHeader';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Calendar from './pages/Calendar';
import Module1Chapter1 from './pages/Module1Chapter1';
import Module1Chapter2 from './pages/Module1Chapter2';
import Module1Chapter4 from './pages/Module1Chapter4';
import Module1Chapter5 from './pages/Module1Chapter5';
import Module2Chapter1 from './pages/Module2Chapter1';
import Module2Chapter2 from './pages/Module2Chapter2';
import Module2Chapter4 from './pages/Module2Chapter4';
import Module2Chapter5 from './pages/Module2Chapter5';
import Module3Chapter1 from './pages/Module3Chapter1';
import Module3Chapter2 from './pages/Module3Chapter2';
import Module3Chapter3 from './pages/Module3Chapter3';
import Module3Chapter4 from './pages/Module3Chapter4';
import Module4Chapter1 from './pages/Module4Chapter1';
import Module4Chapter2 from './pages/Module4Chapter2';
import Module4Chapter3 from './pages/Module4Chapter3';
import Module4Chapter4 from './pages/Module4Chapter4';
import Module5Chapter1 from './pages/Module5Chapter1';
import Module5Chapter2 from './pages/Module5Chapter2';
import Module5Chapter3 from './pages/Module5Chapter3';
import Module5Chapter4 from './pages/Module5Chapter4';
import Module6Chapter2 from './pages/Module6Chapter2';
import Module6Chapter4 from './pages/Module6Chapter4';
import Module6Chapter5 from './pages/Module6Chapter5';
import ModuleReflection from './pages/ModuleReflection';
import PlateBuilderLab from './pages/PlateBuilderLab';
import PlateIconReviewLab from './pages/PlateIconReviewLab';
import SpiceExplorerLab from './pages/SpiceExplorerLab';
import { reflectionPath } from './reflectionData';

export default function App() {
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* GlobalHeader is deliberately rendered OUTSIDE any max-width container
          so it spans the full browser viewport, edge to edge. */}
      <GlobalHeader />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/module-1-chapter-1" element={<Module1Chapter1 />} />
        <Route path="/module-1-chapter-2" element={<Module1Chapter2 />} />
        <Route path="/module-1-chapter-4" element={<Module1Chapter4 />} />
        <Route path="/module-1-chapter-5" element={<Module1Chapter5 />} />
        <Route path="/module-2-chapter-1" element={<Module2Chapter1 />} />
        <Route path="/module-2-chapter-2" element={<Module2Chapter2 />} />
        <Route path="/module-2-chapter-4" element={<Module2Chapter4 />} />
        <Route path="/module-2-chapter-5" element={<Module2Chapter5 />} />
        <Route path="/module-3-chapter-1" element={<Module3Chapter1 />} />
        <Route path="/module-3-chapter-2" element={<Module3Chapter2 />} />
        <Route path="/module-3-chapter-3" element={<Module3Chapter3 />} />
        <Route path="/module-3-chapter-4" element={<Module3Chapter4 />} />
        <Route path="/module-4-chapter-1" element={<Module4Chapter1 />} />
        <Route path="/module-4-chapter-2" element={<Module4Chapter2 />} />
        <Route path="/module-4-chapter-3" element={<Module4Chapter3 />} />
        <Route path="/module-4-chapter-4" element={<Module4Chapter4 />} />
        <Route path="/module-5-chapter-1" element={<Module5Chapter1 />} />
        <Route path="/module-5-chapter-2" element={<Module5Chapter2 />} />
        <Route path="/module-5-chapter-3" element={<Module5Chapter3 />} />
        <Route path="/module-5-chapter-4" element={<Module5Chapter4 />} />
        <Route path="/module-6-chapter-2" element={<Module6Chapter2 />} />
        <Route path="/module-6-chapter-4" element={<Module6Chapter4 />} />
        <Route path="/module-6-chapter-5" element={<Module6Chapter5 />} />
        {/* Isolated test page: deliberately not linked from anywhere (see PlateBuilderLab.jsx). */}
        <Route path="/lab/plate-builder" element={<PlateBuilderLab />} />
        {/* Dev review sheet for the food icons (see PlateIconReviewLab.jsx). */}
        <Route path="/lab/plate-builder/icons" element={<PlateIconReviewLab />} />
        {/* Isolated test page: deliberately not linked from anywhere (see SpiceExplorerLab.jsx). */}
        <Route path="/lab/spice-explorer" element={<SpiceExplorerLab />} />
        <Route path="/lab/spice-explorer/:spiceId" element={<SpiceExplorerLab />} />
        {[1, 2, 3, 4, 5, 6].map((n) => (
          // `key` remounts the page (and its notebook) when moving between modules.
          <Route key={n} path={reflectionPath(n)} element={<ModuleReflection key={n} moduleNumber={n} />} />
        ))}
      </Routes>
    </Box>
  );
}
