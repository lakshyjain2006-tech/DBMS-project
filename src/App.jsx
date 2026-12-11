import { lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from './context/Providers.jsx';
import { Brand, ErrorState, Skeleton } from './components/common.jsx';
import Layout from './components/Layout.jsx';
import Auth from './pages/Auth.jsx';
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Categories = lazy(() => import('./pages/Categories.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Contacts = lazy(() => import('./pages/Contacts.jsx').then(module => ({ default: module.Contacts })));
const ContactDetail = lazy(() => import('./pages/Contacts.jsx').then(module => ({ default: module.ContactDetail })));
const Activity = lazy(() => import('./pages/Insights.jsx').then(module => ({ default: module.Activity })));
const Analytics = lazy(() => import('./pages/Insights.jsx').then(module => ({ default: module.Analytics })));
const Reports = lazy(() => import('./pages/Insights.jsx').then(module => ({ default: module.Reports })));
const LiveSql = lazy(() => import('./pages/Insights.jsx').then(module => ({ default: module.LiveSql })));

export default function App() {
  const { user, sessionError, refreshSession } = useApp();
  const location = useLocation();
  if (user === undefined) return <div className="app-loading"><Brand />{sessionError ? <ErrorState error={sessionError} retry={() => refreshSession()} /> : <Skeleton lines={2} />}</div>;
  if (!user) return <Routes>
    <Route path="/login" element={<Auth />} />
    <Route path="/register" element={<Auth register />} />
    <Route path="*" element={<Navigate to="/login" state={{ from: location.pathname + location.search }} replace />} />
  </Routes>;
  return <Routes>
    <Route element={<Layout />}>
      <Route index element={<Dashboard />} />
      <Route path="contacts" element={<Contacts key="all" />} />
      <Route path="contacts/:id" element={<ContactDetail />} />
      <Route path="favorites" element={<Contacts key="favorites" favorites />} />
      <Route path="categories" element={<Categories />} />
      <Route path="analytics" element={<Analytics />} />
      <Route path="reports" element={<Reports />} />
      <Route path="sql" element={<LiveSql />} />
      <Route path="activity" element={<Activity />} />
      <Route path="settings" element={<Settings />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}
