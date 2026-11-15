// Admin: close single time slots (maintenance, events, trainer day off) and reopen them
import { useState } from 'react';
import { apiRequest } from '../../api';
import { formatDateShort, nextDays, padNumber } from '../../utils/format';
import { PanelTitle, Table } from './adminUi';

export default function AvailabilityPanel({ data, afterChange }) {
  const [type, setType] = useState('facility');
  const items = type === 'facility' ? data.facilities : data.trainers;
  const [itemId, setItemId] = useState(items[0]?.id || '');
  const [date, setDate] = useState(nextDays(1)[0]);
  const [startTime, setStartTime] = useState('');
  const [reason, setReason] = useState('');

  const item = items.find((i) => i.id === itemId) || items[0];

  // The start times this facility/trainer is open
  const times = [];
  if (item) {
    for (let hour = item.openHour; hour < item.closeHour; hour++) times.push(padNumber(hour) + ':00');
  }
  const chosenTime = times.includes(startTime) ? startTime : times[0];

  function changeType(newType) {
    setType(newType);
    const list = newType === 'facility' ? data.facilities : data.trainers;
    setItemId(list[0]?.id || '');
  }

  async function handleClose(event) {
    event.preventDefault();
    try {
      await apiRequest('/api/admin/blocked-slots', {
        method: 'POST',
        body: { type, id: item.id, date, startTime: chosenTime, reason }
      });
      setReason('');
      await afterChange('Slot closed. Customers now see it as unavailable.');
    } catch (error) {
      afterChange(error.message, 'error');
    }
  }

  async function handleReopen(blocked) {
    try {
      await apiRequest('/api/admin/blocked-slots/' + blocked.id, { method: 'DELETE' });
      await afterChange('Slot reopened for booking.');
    } catch (error) {
      afterChange(error.message, 'error');
    }
  }

  return (
    <section>
      <PanelTitle title="Close a time slot" />
      <p className="mb-4 text-muted">
        Closed slots can't be booked. Opening hours themselves are changed by editing a facility or trainer.
      </p>

      <form onSubmit={handleClose} className="panel mb-7 grid gap-x-3.5 p-5 sm:grid-cols-2">
        <div className="mb-4">
          <label className="label" htmlFor="block-type">Type</label>
          <select id="block-type" className="input" value={type} onChange={(e) => changeType(e.target.value)}>
            <option value="facility">Facility</option>
            <option value="trainer">Trainer</option>
          </select>
        </div>
        <div className="mb-4">
          <label className="label" htmlFor="block-item">Facility or trainer</label>
          <select id="block-item" className="input" value={item?.id || ''} onChange={(e) => setItemId(e.target.value)}>
            {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        </div>
        <div className="mb-4">
          <label className="label" htmlFor="block-date">Date</label>
          <input id="block-date" type="date" className="input" min={nextDays(1)[0]} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="mb-4">
          <label className="label" htmlFor="block-time">Start time</label>
          <select id="block-time" className="input" value={chosenTime || ''} onChange={(e) => setStartTime(e.target.value)}>
            {times.map((time) => <option key={time} value={time}>{time} to {padNumber(Number(time.slice(0, 2)) + 1)}:00</option>)}
          </select>
        </div>
        <div className="mb-4 sm:col-span-2">
          <label className="label" htmlFor="block-reason">Reason (optional)</label>
          <input id="block-reason" className="input" maxLength={80} placeholder="Pool maintenance" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <div><button type="submit" className="btn btn-primary btn-small" disabled={!item}>Close slot</button></div>
      </form>

      <PanelTitle title="Closed slots" />
      <Table headers={['Date', 'Time', 'Closed for', 'Reason', '']} isEmpty={data.blockedSlots.length === 0} emptyText="No closed slots. Everything follows the normal opening hours.">
        {data.blockedSlots.map((blocked) => (
          <tr key={blocked.id}>
            <td>{formatDateShort(blocked.blockDate)}</td>
            <td>{blocked.startTime}</td>
            <td>{blocked.itemName}<br /><span className="text-muted">{blocked.type === 'facility' ? 'Facility' : 'Trainer'}</span></td>
            <td>{blocked.reason || <span className="text-muted">No reason given</span>}</td>
            <td><button type="button" className="btn btn-secondary btn-small" onClick={() => handleReopen(blocked)}>Reopen</button></td>
          </tr>
        ))}
      </Table>
    </section>
  );
}
