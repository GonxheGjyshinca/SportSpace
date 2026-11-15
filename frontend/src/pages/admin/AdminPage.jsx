// ============================================================
// AdminPage - dashboard for administrators
// Hiding this page from normal users is only for convenience:
// the backend checks requireAdmin on every /api/admin request.
// ============================================================
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiRequest } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { Alert, EmptyState, Loading, PageHeader } from '../../components/ui';
import ReservationsPanel from './ReservationsPanel';
import CatalogPanel from './CatalogPanel';
import UsersPanel from './UsersPanel';
import AvailabilityPanel from './AvailabilityPanel';
import BlockchainPanel from './BlockchainPanel';

const TABS = [
  ['reservations', 'Reservations'],
  ['facilities', 'Facilities'],
  ['trainers', 'Trainers'],
  ['users', 'Users'],
  ['availability', 'Availability'],
  ['blockchain', 'Blockchain']
];

export default function AdminPage() {
  const { user, isAdmin, isLoading: authLoading } = useAuth();
  const [data, setData] = useState(null); // everything shown on the dashboard
  const [error, setError] = useState('');
  const [tab, setTab] = useState('reservations');
  const [notice, setNotice] = useState({ type: 'success', text: '' });

  // Loads all dashboard data at once (5 requests in parallel)
  const reload = useCallback(async () => {
    try {
      const [reservations, facilities, trainers, users, blockedSlots] = await Promise.all([
        apiRequest('/api/admin/reservations'),
        apiRequest('/api/facilities'),
        apiRequest('/api/trainers'),
        apiRequest('/api/admin/users'),
        apiRequest('/api/admin/blocked-slots')
      ]);
      setData({ reservations, facilities, trainers, users, blockedSlots });
    } catch (problem) {
      setError(problem.message);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) reload();
  }, [isAdmin, reload]);

  // Panels call this after a change: show a message and refresh the data
  const afterChange = useCallback(async (text, type = 'success') => {
    setNotice({ type, text });
    if (type === 'success') await reload();
  }, [reload]);

  if (authLoading) return <div className="page"><Loading /></div>;

  if (!user || !isAdmin) {
    return (
      <div className="page">
        <PageHeader title="Admin dashboard" />
        <EmptyState
          title="Admins only"
          text={user ? 'Your account does not have access to the admin dashboard.' : 'Log in with an admin account to open the dashboard.'}
        >
          {user ? <Link to="/" className="btn btn-secondary">Back to home</Link> : <Link to="/login?next=/admin" className="btn btn-primary">Log in</Link>}
        </EmptyState>
      </div>
    );
  }

  if (error) return <div className="page pt-14"><Alert>{error}</Alert></div>;
  if (!data) return <div className="page pt-14"><Loading text="Loading dashboard..." /></div>;

  const stats = [
    [data.reservations.filter((r) => r.isUpcoming).length, 'upcoming reservations'],
    [data.reservations.filter((r) => r.onChain && r.status === 'confirmed').length, 'recorded on-chain'],
    [data.users.length, 'registered users'],
    [data.facilities.length + data.trainers.length, 'facilities and trainers']
  ];

  return (
    <div className="page">
      <PageHeader title="Admin dashboard">Manage reservations, facilities, trainers, users, opening times and the booking contract.</PageHeader>

      <div className="mb-7 grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([number, label]) => (
          <div key={label} className="panel px-5 py-[18px]">
            <strong className="block font-display text-[2.3rem] leading-none">{number}</strong>
            <span className="text-sm text-muted">{label}</span>
          </div>
        ))}
      </div>

      <div className="no-scrollbar mb-6 flex gap-1.5 overflow-x-auto border-b border-line" role="tablist">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => { setTab(key); setNotice({ type: 'success', text: '' }); }}
            className={'-mb-px shrink-0 cursor-pointer border-b-[3px] px-[18px] py-3 font-bold ' + (tab === key ? 'border-teal text-ink' : 'border-transparent text-muted hover:text-ink')}
          >
            {label}
          </button>
        ))}
      </div>

      <Alert type={notice.type}>{notice.text}</Alert>

      {tab === 'reservations' && <ReservationsPanel reservations={data.reservations} afterChange={afterChange} />}
      {tab === 'facilities' && <CatalogPanel kind="facility" items={data.facilities} afterChange={afterChange} />}
      {tab === 'trainers' && <CatalogPanel kind="trainer" items={data.trainers} afterChange={afterChange} />}
      {tab === 'users' && <UsersPanel users={data.users} />}
      {tab === 'availability' && <AvailabilityPanel data={data} afterChange={afterChange} />}
      {tab === 'blockchain' && <BlockchainPanel afterChange={afterChange} />}
    </div>
  );
}

