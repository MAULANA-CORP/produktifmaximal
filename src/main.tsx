import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import AppShell from './components/AppShell';
import AuthPage from './pages/AuthPage';
import TodayPage from './pages/TodayPage';
import ProductivityPage from './pages/ProductivityPage';
import FinancePage from './pages/finance/FinancePage';
import InvestPage from './pages/InvestPage';
import SubscriptionPage from './pages/SubscriptionPage';
import GoalsPage from './pages/GoalsPage';
import IbadahPage from './pages/IbadahPage';
import ZakatPage from './pages/ZakatPage';
import ReportPage from './pages/ReportPage';
import GuidePage from './pages/guide/GuidePage';
import TelegramPage from './pages/TelegramPage';
import HafalanPage from './pages/HafalanPage';
import MurabahahPage from './pages/MurabahahPage';
import BusinessPage from './pages/BusinessPage';
import CalendarPage from './pages/CalendarPage';
import './index.css';

function App() {
  const { session, loading } = useAuth();

  if (loading) {
    return <div className="flex min-h-dvh items-center justify-center text-sm text-muted">Memuat...</div>;
  }
  if (!session) return <AuthPage />;

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<TodayPage />} />
        <Route path="produktivitas" element={<ProductivityPage />} />
        <Route path="keuangan" element={<FinancePage />} />
        <Route path="investasi" element={<InvestPage />} />
        <Route path="langganan" element={<SubscriptionPage />} />
        <Route path="goals" element={<GoalsPage />} />
        <Route path="ibadah" element={<IbadahPage />} />
        <Route path="zakat" element={<ZakatPage />} />
        <Route path="hafalan" element={<HafalanPage />} />
        <Route path="murobahah" element={<MurabahahPage />} />
        <Route path="bisnis" element={<BusinessPage />} />
        <Route path="kalender" element={<CalendarPage />} />
        <Route path="laporan" element={<ReportPage />} />
        <Route path="panduan" element={<GuidePage />} />
        <Route path="telegram" element={<TelegramPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
