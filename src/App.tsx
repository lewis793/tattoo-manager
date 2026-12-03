import { Navigate, Route, Routes } from 'react-router-dom';
import SiteLayout from './site/SiteLayout';
import Home from './site/Home';
import Work from './site/Work';
import About from './site/About';
import Info from './site/Info';
import Book from './site/Book';
import TryOn from './site/TryOn';
import ClientPortal from './pages/ClientPortal';
import AdminLayout from './pages/admin/AdminLayout';
import Board from './pages/admin/Board';
import EnquiryDetailPage from './pages/admin/EnquiryDetail';
import SettingsPage from './pages/admin/Settings';
import PortfolioAdmin from './pages/admin/Portfolio';
import FlashAdmin from './pages/admin/Flash';
import { api } from './lib/api';

export default function App() {
  return (
    <>
      {api.mode === 'demo' && (
        <div className="demo-banner">
          Demo: data is saved in this browser only. Studio login password is <b>demo</b>.
        </div>
      )}
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/work" element={<Work />} />
          <Route path="/about" element={<About />} />
          <Route path="/info" element={<Info />} />
          <Route path="/book" element={<Book />} />
          <Route path="/try-on" element={<TryOn />} />
          <Route path="/c/:token" element={<ClientPortal />} />
        </Route>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Board />} />
          <Route path="e/:id" element={<EnquiryDetailPage />} />
          <Route path="portfolio" element={<PortfolioAdmin />} />
          <Route path="flash" element={<FlashAdmin />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
