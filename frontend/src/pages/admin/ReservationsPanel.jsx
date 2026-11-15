// Admin: all reservations, with filter, search and cancel
import { useState } from 'react';
import { useWallet } from '../../context/WalletContext';
import { cancelReservation, needsOnChainCancel } from '../../blockchain/cancelReservation';
import { explorerTxUrl, walletErrorMessage } from '../../blockchain/contract';
import { formatDateShort, formatPrice, shortHash } from '../../utils/format';
import { PanelTitle, Table } from './adminUi';

export default function ReservationsPanel({ reservations, afterChange }) {
  const wallet = useWallet();
  const [filter, setFilter] = useState('upcoming');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);

  const searchText = search.trim().toLowerCase();
  const visible = reservations.filter((r) => {
    if (filter === 'upcoming' && !r.isUpcoming) return false;
    if (filter === 'past' && (r.isUpcoming || r.status === 'cancelled')) return false;
    if (filter === 'cancelled' && r.status !== 'cancelled') return false;
    if (searchText && !(r.userName + ' ' + r.userEmail + ' ' + r.itemName).toLowerCase().includes(searchText)) return false;
    return true;
  });
  // Upcoming bookings read best soonest-first
  if (filter === 'upcoming') {
    visible.sort((a, b) => (a.bookingDate + a.startTime).localeCompare(b.bookingDate + b.startTime));
  }

  async function handleCancel(reservation) {
    const onChainNote = needsOnChainCancel(reservation, wallet.config)
      ? ' It is on the blockchain, so your admin wallet (the contract owner) must approve the cancellation.'
      : '';
    if (!confirm('Cancel this reservation for ' + reservation.userName + '?' + onChainNote)) return;
    setBusyId(reservation.id);
    try {
      await cancelReservation(reservation, wallet);
      await afterChange('Reservation cancelled. The slot is free again.');
    } catch (error) {
      afterChange(error.status ? error.message : walletErrorMessage(error), 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <PanelTitle title="All reservations">
        <select className="input min-h-10 w-auto py-2" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Show">
          <option value="upcoming">Upcoming</option>
          <option value="all">All</option>
          <option value="past">Past</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <input className="input min-h-10 w-auto py-2" type="search" placeholder="Search name or place" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" />
      </PanelTitle>

      <Table headers={['Date', 'Time', 'Booked', 'Customer', 'Price', 'Blockchain', 'Status', '']} isEmpty={visible.length === 0} emptyText="No reservations match this filter.">
        {visible.map((r) => {
          let status = <span className="badge bg-success/15 text-success">Upcoming</span>;
          if (r.status === 'cancelled') status = <span className="badge bg-danger/15 text-danger">Cancelled</span>;
          else if (!r.isUpcoming) status = <span className="badge text-muted">Completed</span>;
          const txUrl = r.txHash && explorerTxUrl(wallet.config, r.txHash);
          return (
            <tr key={r.id}>
              <td>{formatDateShort(r.bookingDate)}</td>
              <td>{r.startTime} to {r.endTime}</td>
              <td>{r.itemName}<br /><span className="text-muted">{r.type === 'facility' ? 'Facility' : 'Trainer'}</span></td>
              <td>{r.userName}<br /><span className="text-muted">{r.userEmail}</span></td>
              <td>{formatPrice(r.totalPrice)}</td>
              <td>
                {r.onChain
                  ? (txUrl ? <a className="text-polygon" href={txUrl} target="_blank" rel="noreferrer">{shortHash(r.txHash)}</a> : <span className="text-polygon">{shortHash(r.txHash)}</span>)
                  : <span className="text-muted">Not recorded</span>}
              </td>
              <td>{status}</td>
              <td>
                {r.isUpcoming && (
                  <button type="button" className="btn btn-danger btn-small" disabled={busyId === r.id} onClick={() => handleCancel(r)}>
                    {busyId === r.id ? 'Cancelling...' : 'Cancel'}
                  </button>
                )}
              </td>
            </tr>
          );
        })}
      </Table>
    </section>
  );
}
