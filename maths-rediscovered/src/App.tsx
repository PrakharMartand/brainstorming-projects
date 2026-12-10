import { HashRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { About } from './pages/About';
import { Archive } from './pages/Archive';
import { Home } from './pages/Home';
import { NotFound } from './pages/NotFound';
import { Saved } from './pages/Saved';
import { TheoremPage } from './pages/TheoremPage';

// HashRouter keeps deep links working on static hosting (GitHub Pages) without rewrites.
export function App() {
  return (
    <HashRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/archive" element={<Archive />} />
          <Route path="/t/:slug" element={<TheoremPage />} />
          <Route path="/saved" element={<Saved />} />
          <Route path="/about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Layout>
    </HashRouter>
  );
}
