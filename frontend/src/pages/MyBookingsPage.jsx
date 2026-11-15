// My bookings: upcoming and past reservations of the logged-in user
// APIs: GET /api/my-bookings, DELETE /api/reservations/:id
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import { useWallet } from '../context/WalletContext';
import OnChainRecord from '../components/OnChainRecord';
import { Alert, EmptyState, ItemImage, Loading, PageHeader } from '../components/ui';
import { cancelReservation, needsOnChainCancel } from '../blockchain/cancelReservation';
import { walletErrorMessage } from '../blockchain/contract';
import { categoryLabel, formatDateLong, formatDateShort, formatPrice } from '../utils/format';

export default function MyBookingsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const wallet = useWallet();
  const [bookings, setBookings] = useState({ upcoming: [], past: [] });
  const [activeTab, setActiveTab] = useState('upcoming');
  const [isLoading, setIsLoading] = useState(true);
  const [notice, setNotice] = useState({ type: 'success', text: '' });
  const [cancellingId, setCancellingId] = useState(null);

  const loadBookings = useCallback(async () => {
    try {
      setBookings(await apiRequest('/api/my-bookings'));
    } catch (error) {
      setNotice({ type: 'error', text: error.message });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) loadBookings();
  }, [user, loadBookings]);

  async function handleCancel(booking) {
    const onChainNote = needsOnChainCancel(booking, wallet.config) ? ' Your wallet will ask you to approve the cancellation on ' + wallet.config.chainName + '.' : '';
    if (!confirm('Cancel ' + booking.itemName + ' on ' + formatDateShort(booking.bookingDate) + ' at ' + booking.startTime + '?' + onChainNote)) return;

    setCancellingId(booking.id);
    setNotice({ type: 'success', text: '' });
    try {
      await cancelReservation(booking, wallet);
      setNotice({ type: 'success', text: 'Booking cancelled. The time slot is free again.' });
      await loadBookings();
    } catch (error) {
      setNotice({ type: 'error', text: error.status ? error.message : walletErrorMessage(error) });
    } finally {
      setCancellingId(null);
    }
  }

  // Replace one booking in the list after it was recorded on-chain
  function updateBooking(updated) {
    setBookings({ ...bookings, upcoming: bookings.upcoming.map((b) => (b.id === updated.id ? updated : b)) });
    setNotice({ type: 'success', text: 'Booking recorded on ' + (wallet.config?.chainName || 'Polygon') + '.' });
  }

  if (authLoading) return <div className="page"><Loading /></div>;

  if (!user) {
    return (
      <div className="page">
        <PageHeader title="My bookings" />
        <EmptyState title="Log in to see your bookings" text="Your reservations are linked to your account.">
          <Link to="/login?next=/my-bookings" className="btn btn-primary">Log in</Link>
        </EmptyState>
      </div>
    );
  }

  const list = bookings[activeTab];

  return (
    <div className="page">
      <PageHeader title="My bookings">Upcoming sessions can be cancelled until they start. The time then opens up for others.</PageHeader>

      <div className="no-scrollbar mb-6 flex gap-1.5 overflow-x-auto border-b border-line" role="tablist">
        {[['upcoming', 'Upcoming'], ['past', 'Past and cancelled']].map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            onClick={() => { setActiveTab(key); setNotice({ type: 'success', text: '' }); }}
            className={'-mb-px shrink-0 cursor-pointer border-b-[3px] px-[18px] py-3 font-bold ' + (activeTab === key ? 'border-teal text-ink' : 'border-transparent text-muted hover:text-ink')}
          >
            {label}
            <span className="ml-1.5 inline-block min-w-6 rounded-full bg-navy-700 px-1.5 text-[0.8rem]">{bookings[key].length}</span>
          </button>
        ))}
      </div>

      <Alert type={notice.type}>{notice.text}</Alert>

      {isLoading ? (
        <Loading text="Loading your bookings..." />
      ) : list.length === 0 ? (
        activeTab === 'upcoming' ? (
          <EmptyState title="No upcoming bookings" text="Find a free lane, court or coach and it will show up here.">
            <Link to="/booking" className="btn btn-primary">Book a session</Link>
          </EmptyState>
        ) : (
          <EmptyState title="No past bookings yet" text="Sessions you have played or cancelled will appear here." />
        )
      ) : (
        <div className="grid gap-3.5">
          {list.map((booking) => (
            <BookingItem
              key={booking.id}
              booking={booking}
              isCancelling={cancellingId === booking.id}
              onCancel={() => handleCancel(booking)}
              onRecorded={updateBooking}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function BookingItem({ booking, isCancelling, onCancel, onRecorded }) {
  let badge = <span className="badge bg-success/15 text-success">Confirmed</span>;
  if (booking.status === 'cancelled') badge = <span className="badge bg-danger/15 text-danger">Cancelled</span>;
  else if (!booking.isUpcoming) badge = <span className="badge text-muted">Completed</span>;

  const typeText = booking.type === 'facility' ? categoryLabel(booking.itemDetail) : 'Trainer, ' + booking.itemDetail;

  return (
    <article className={'grid grid-cols-[84px_1fr] items-center gap-4 rounded-2xl border border-line bg-navy-900 p-3.5 md:grid-cols-[96px_1fr_auto] md:py-4 md:pl-4 md:pr-5 ' + (booking.isUpcoming ? '' : 'opacity-75')}>
      <ItemImage src={booking.imageUrl} className="h-[84px] w-[84px] rounded-xl md:h-24 md:w-24" />
      <div className="min-w-0">
        <h3 className="mb-1 text-[1.4rem]">{booking.itemName}</h3>
        <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.92rem] text-muted">
          <strong className="font-semibold text-ink">{formatDateLong(booking.bookingDate)}</strong>
          <span>{booking.startTime} to {booking.endTime}</span>
          <span>{typeText}</span>
          <span>{formatPrice(booking.totalPrice)}</span>
        </div>
        <OnChainRecord reservation={booking} onRecorded={onRecorded} compact />
      </div>
      <div className="col-span-full flex items-center justify-between gap-3 border-t border-line pt-3 md:col-auto md:flex-col md:items-end md:border-t-0 md:pt-0">
        {badge}
        {booking.isUpcoming && (
          <button type="button" className="btn btn-danger btn-small" onClick={onCancel} disabled={isCancelling}>
            {isCancelling ? 'Cancelling...' : 'Cancel booking'}
          </button>
        )}
      </div>
    </article>
  );
}
