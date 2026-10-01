import { useEffect } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import Home from '@/pages/Home';
import NewCareer from '@/pages/NewCareer';
import Career from '@/pages/Career/Career';
import Saves from '@/pages/Saves';
import Settings from '@/pages/Settings';
import Database from '@/pages/Database';
import Guida from '@/pages/Guida';
import Preview from '@/pages/Preview';
import Toast from '@/components/ui/Toast';
import { useGameStore } from '@/store/useGameStore';
import { purgeOrphanedSaves } from '@/lib/storage/save';

function PublicLayout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <main>
      <Outlet />
    </main>
  );
}

export default function App() {
  const toast = useGameStore(s => s.toast);
  const dismiss = useGameStore(s => s.dismissToast);

  useEffect(() => {
    const freed = purgeOrphanedSaves();
    if (freed > 0) console.info(`puliti ${freed} chunk orfani`);
  }, []);

  const settings = useGameStore(s => s.settings);
  const persistSettings = useGameStore(s => s.persistSettings);
  useEffect(() => { persistSettings(); }, [settings, persistSettings]);

  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route element={<PublicLayout />}>
          <Route path="/saves" element={<Saves />} />
          <Route path="/database" element={<Database />} />
          <Route path="/guida" element={<Guida />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
        <Route path="/preview" element={<Preview />} />
        <Route path="/new" element={<NewCareer />} />
        <Route path="/career/:id/*" element={<Career />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {toast && <Toast message={toast} onClose={dismiss} />}
    </>
  );
}
