// ============================================================
// BookingPage - the reservation page
// Flow: type (facility/trainer) -> item -> date -> time -> confirm -> record on Polygon
// APIs: GET /api/facilities | /api/trainers, GET /api/availability, POST /api/reservations
// ============================================================
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import OnChainRecord from '../components/OnChainRecord';
import { Alert, EmptyState, ItemImage, Loading, PageHeader } from '../components/ui';
import { BOOKING_DAYS_AHEAD, categoryLabel, formatDateLong, formatDateShort, formatPrice, nextDays, parseDateString } from '../utils/format';

const BOOKABLE_DAYS = nextDays(BOOKING_DAYS_AHEAD);
const SLOT_LABELS = { available: 'Free', booked: 'Booked', blocked: 'Closed', past: 'Passed' };

// Price and detail text differ between facilities and trainers
const priceOf = (type, item) => (type === 'facility' ? item.pricePerHour : item.pricePerSession);
const detailOf = (type, item) => (type === 'facility' ? categoryLabel(item.category) : item.specialty);

function StepTitle({ number, children }) {
  return (
    <h2 className="mb-[18px] flex items-center gap-3 text-[1.6rem]">
      <span className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-navy-700 text-lg text-teal">{number}</span>
      {children}
    </h2>
  );
}

export default function BookingPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Initial choice from the URL, e.g. /booking?type=trainer&id=...&date=2026-11-20&time=10:00
  const initialDate = BOOKABLE_DAYS.includes(searchParams.get('date')) ? searchParams.get('date') : BOOKABLE_DAYS[0];
  const [type, setType] = useState(searchParams.get('type') === 'trainer' ? 'trainer' : 'facility');
  const [items, setItems] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [date, setDate] = useState(initialDate);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);

  const [itemsLoading, setItemsLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [itemsError, setItemsError] = useState('');
  const [slotsError, setSlotsError] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);   // the saved reservation
  const [slotsVersion, setSlotsVersion] = useState(0); // bump to reload slots

  // Values from the URL that should be used only once
  const itemIdFromUrl = useRef(searchParams.get('id'));
  const timeFromUrl = useRef(searchParams.get('time'));
  const summaryRef = useRef(null);
  const dateStripRef = useRef(null);

  // 1. Load facilities or trainers whenever the type changes
  useEffect(() => {
    let ignore = false;
    setItemsLoading(true);
    setItemsError('');
    setSelectedItem(null);
    apiRequest(type === 'facility' ? '/api/facilities' : '/api/trainers')
      .then((list) => {
        if (ignore) return;
        setItems(list);
        // Select the item from the URL, or the first one so slots show right away
        const fromUrl = list.find((item) => item.id === itemIdFromUrl.current);
        itemIdFromUrl.current = null;
        setSelectedItem(fromUrl || list[0] || null);
      })
      .catch((error) => !ignore && setItemsError(error.message))
      .finally(() => !ignore && setItemsLoading(false));
    return () => { ignore = true; };
  }, [type]);

  // 2. Load the time slots whenever item or date changes
  useEffect(() => {
    if (!selectedItem) return;
    let ignore = false; // ignore old answers when the user clicks quickly
    setSlotsLoading(true);
    setSlotsError('');
    const params = new URLSearchParams({ type, id: selectedItem.id, date });
    apiRequest('/api/availability?' + params)
      .then((data) => {
        if (ignore) return;
        setSlots(data.slots);
        // Coming back from the login page: select the time chosen before
        if (timeFromUrl.current) {
          const saved = data.slots.find((slot) => slot.startTime === timeFromUrl.current && slot.status === 'available');
          if (saved) setSelectedSlot(saved);
          timeFromUrl.current = null;
        }
      })
      .catch((error) => !ignore && setSlotsError(error.message))
      .finally(() => !ignore && setSlotsLoading(false));
    return () => { ignore = true; };
  }, [type, selectedItem, date, slotsVersion]);

  // Keep the choice in the address bar (refresh and login redirect keep it)
  useEffect(() => {
    const params = { type, date };
    if (selectedItem) params.id = selectedItem.id;
    setSearchParams(params, { replace: true });
  }, [type, selectedItem, date, setSearchParams]);

  // Scroll the date strip so the selected date is visible
  useEffect(() => {
    const strip = dateStripRef.current;
    const pill = strip?.querySelector('[aria-pressed="true"]');
    if (pill) strip.scrollLeft = pill.offsetLeft - strip.offsetLeft - 16;
  }, []);

  function changeType(newType) {
    if (newType === type) return;
    setType(newType);
    setSelectedSlot(null);
    setConfirmed(null);
    setMessage('');
  }

  function chooseItem(item) {
    setSelectedItem(item);
    setSelectedSlot(null);
    setConfirmed(null);
    setMessage('');
  }

  function chooseDate(newDate) {
    setDate(newDate);
    setSelectedSlot(null);
    setConfirmed(null);
    setMessage('');
  }

  function chooseSlot(slot) {
    setSelectedSlot(slot);
    setConfirmed(null);
    setMessage('');
  }

  // Send the booking. We only send WHAT to book - the server checks
  // availability again and calculates the price itself.
  async function confirmBooking() {
    setIsSubmitting(true);
    setMessage('');
    try {
      const data = await apiRequest('/api/reservations', {
        method: 'POST',
        body: { type, id: selectedItem.id, date, startTime: selectedSlot.startTime }
      });
      setConfirmed(data.reservation);
      setSelectedSlot(null);
      setSlotsVersion((v) => v + 1); // the slot now shows "Booked"
      if (window.innerWidth < 1000) summaryRef.current?.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
      setMessage(error.message);
      if (error.status === 409) {
        setSelectedSlot(null); // someone else took it
        setSlotsVersion((v) => v + 1);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const freeCount = slots.filter((slot) => slot.status === 'available').length;
  const loginUrl = '/login?next=' + encodeURIComponent(
    '/booking?type=' + type + '&id=' + (selectedItem?.id || '') + '&date=' + date + (selectedSlot ? '&time=' + selectedSlot.startTime : '')
  );

  return (
    <div className="page">
      <PageHeader title="Book a session">Choose what you want to book, pick a day and a free time. Each slot is one hour.</PageHeader>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-7 pb-10 min-[1000px]:grid-cols-[minmax(0,1fr)_360px] min-[1000px]:gap-9">
        {/* ---------- Left: the four steps ---------- */}
        <div className="divide-y divide-line">
          <section className="pb-[26px]">
            <StepTitle number="1">What would you like to book?</StepTitle>
            <div className="grid w-full max-w-[420px] grid-cols-2 rounded-full border border-line bg-navy-900 p-[5px]" role="group" aria-label="Booking type">
              {['facility', 'trainer'].map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={type === option}
                  onClick={() => changeType(option)}
                  className={'min-h-[46px] cursor-pointer rounded-full font-bold transition-colors ' + (type === option ? 'bg-teal text-navy-950' : 'text-muted')}
                >
                  {option === 'facility' ? 'Facilities' : 'Trainers'}
                </button>
              ))}
            </div>
          </section>

          <section className="py-[26px]">
            <StepTitle number="2">{type === 'facility' ? 'Choose a facility' : 'Choose a trainer'}</StepTitle>
            {itemsLoading ? (
              <Loading />
            ) : itemsError ? (
              <Alert>{itemsError}</Alert>
            ) : items.length === 0 ? (
              <EmptyState title="Nothing to book yet" text={'No ' + type + ' has been added yet.'} />
            ) : (
              // Sideways scroll on phones, two-column grid on bigger screens
              <div className="grid snap-x snap-mandatory auto-cols-[78%] grid-flow-col gap-3 overflow-x-auto px-0.5 pb-3 pt-1 sm:grid-flow-row sm:grid-cols-2 sm:overflow-visible">
                {items.map((item) => {
                  const isSelected = selectedItem?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => chooseItem(item)}
                      className={
                        'relative flex cursor-pointer snap-start items-center gap-3.5 rounded-2xl border-2 p-2.5 pr-4 text-left transition-colors ' +
                        (isSelected ? 'border-teal bg-teal/8' : 'border-line bg-navy-900 hover:border-muted')
                      }
                    >
                      <ItemImage src={item.imageUrl} className="h-[72px] w-[72px] shrink-0 rounded-xl" />
                      <span>
                        <span className="block font-bold leading-tight">{item.name}</span>
                        <span className="block text-sm text-muted">{detailOf(type, item)}</span>
                        <span className="block text-sm text-muted">{formatPrice(priceOf(type, item))} / {type === 'facility' ? 'hour' : 'session'}</span>
                      </span>
                      {isSelected && (
                        <span className="absolute right-2.5 top-2.5 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-teal text-navy-950">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="py-[26px]">
            <StepTitle number="3">Choose a date</StepTitle>
            <div ref={dateStripRef} className="flex snap-x gap-2.5 overflow-x-auto px-0.5 pb-3 pt-1" role="group" aria-label="Date">
              {BOOKABLE_DAYS.map((day, index) => {
                const dayDate = parseDateString(day);
                const isSelected = day === date;
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={formatDateLong(day)}
                    onClick={() => chooseDate(day)}
                    className={
                      'flex w-[74px] shrink-0 cursor-pointer snap-start flex-col items-center gap-0.5 rounded-2xl border-2 px-1.5 py-3 transition-colors ' +
                      (isSelected ? 'border-teal bg-teal text-navy-950' : 'border-line bg-navy-900 text-muted hover:border-muted hover:text-ink')
                    }
                  >
                    <span className="text-[0.8rem] font-semibold">{index === 0 ? 'Today' : dayDate.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                    <span className={'font-display text-[1.9rem] font-bold leading-none ' + (isSelected ? 'text-navy-950' : 'text-ink')}>{dayDate.getDate()}</span>
                    <span className="text-[0.78rem]">{dayDate.toLocaleDateString('en-GB', { month: 'short' })}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="pt-[26px]">
            <StepTitle number="4">Choose a time</StepTitle>
            <div className="mb-4 flex flex-wrap gap-4 text-sm text-muted" aria-hidden="true">
              <span className="inline-flex items-center gap-1.5"><i className="h-3.5 w-3.5 rounded border-2 border-teal" />Free</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-3.5 w-3.5 rounded border-2 border-teal bg-teal" />Selected</span>
              <span className="inline-flex items-center gap-1.5"><i className="slot-closed h-3.5 w-3.5 rounded border-2 border-line" />Booked, closed or passed</span>
            </div>

            {slotsLoading ? (
              <Loading text="Checking availability..." />
            ) : slotsError ? (
              <Alert>{slotsError}</Alert>
            ) : !selectedItem ? null : slots.length === 0 ? (
              <EmptyState title="No opening hours" text={'This ' + type + ' has no bookable hours on this day.'} />
            ) : (
              <>
                {freeCount === 0 && (
                  <Alert type="info">
                    {slots.every((slot) => slot.status === 'past')
                      ? "All of today's times have passed. Pick another date above."
                      : 'This day is fully booked. Try another date above.'}
                  </Alert>
                )}
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(100px,1fr))]">
                  {slots.map((slot) => {
                    const isSelected = selectedSlot?.startTime === slot.startTime;
                    const isAvailable = slot.status === 'available';
                    const label = isSelected ? 'Selected' : SLOT_LABELS[slot.status];
                    return (
                      <button
                        key={slot.startTime}
                        type="button"
                        disabled={!isAvailable}
                        aria-pressed={isSelected}
                        aria-label={slot.startTime + ' to ' + slot.endTime + ', ' + label}
                        onClick={() => chooseSlot(slot)}
                        className={
                          'flex min-h-[62px] flex-col items-center justify-center rounded-[14px] border-2 px-1 py-2 transition ' +
                          (isSelected
                            ? 'cursor-pointer border-teal bg-teal text-navy-950'
                            : isAvailable
                              ? 'cursor-pointer border-teal/45 bg-navy-900 hover:-translate-y-px hover:border-teal hover:bg-teal/8'
                              : 'slot-closed cursor-not-allowed border-navy-700 text-[#5d7398]')
                        }
                      >
                        <span className={'font-display text-[1.35rem] font-bold leading-tight ' + (isAvailable ? '' : 'line-through decoration-2')}>{slot.startTime}</span>
                        <span className={'text-xs ' + (isSelected ? 'font-semibold text-navy-900' : isAvailable ? 'text-muted' : 'text-[#6f86ab]')}>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </div>

        {/* ---------- Right: summary / confirmation ---------- */}
        <aside ref={summaryRef} className="panel overflow-hidden rounded-[26px] min-[1000px]:sticky min-[1000px]:top-[94px]" aria-live="polite">
          {confirmed ? (
            <div className="p-[22px] text-center">
              <div className="mx-auto mb-3.5 mt-1 flex h-[68px] w-[68px] animate-[pop_.35s_ease-out] items-center justify-center rounded-full bg-success/15 text-success">
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              </div>
              <h3 className="mb-1 text-[1.7rem]">Booking confirmed</h3>
              <p className="mb-4 text-muted">See you there!</p>
              <dl className="mb-5 grid gap-2.5 text-left">
                <SummaryRow label="Where" value={confirmed.itemName} />
                <SummaryRow label="Date" value={formatDateShort(confirmed.bookingDate)} />
                <SummaryRow label="Time" value={confirmed.startTime + ' to ' + confirmed.endTime} />
                <SummaryRow label="Paid at the desk" value={formatPrice(confirmed.totalPrice)} />
              </dl>
              <div className="mb-4 text-left">
                <OnChainRecord reservation={confirmed} onRecorded={setConfirmed} />
              </div>
              <Link to="/my-bookings" className="btn btn-primary mb-2 w-full">View my bookings</Link>
              <button type="button" className="btn btn-secondary w-full" onClick={() => setConfirmed(null)}>Book another time</button>
            </div>
          ) : (
            <>
              <ItemImage src={selectedItem?.imageUrl} className="h-[150px]" />
              <div className="p-[22px]">
                <h3 className="mb-4 text-[1.7rem]">{selectedItem ? selectedItem.name : 'Your booking'}</h3>
                <dl className="mb-[18px] grid gap-2.5">
                  <SummaryRow label="Type" value={type === 'facility' ? 'Facility' : 'Personal trainer'} />
                  <SummaryRow label="Date" value={formatDateShort(date)} />
                  <SummaryRow label="Time" value={selectedSlot ? selectedSlot.startTime + ' to ' + selectedSlot.endTime : 'Not chosen yet'} />
                  <SummaryRow label="Duration" value="1 hour" />
                </dl>
                <div className="mb-4 flex items-baseline justify-between border-t border-line py-4">
                  <span>Total</span>
                  <span className="font-display text-[2.3rem] font-bold leading-none text-teal">{selectedItem ? formatPrice(priceOf(type, selectedItem)) : '–'}</span>
                </div>
                <Alert>{message}</Alert>
                {!selectedSlot ? (
                  <button type="button" className="btn btn-primary w-full" disabled>Choose a time slot</button>
                ) : !user ? (
                  <>
                    <Link to={loginUrl} className="btn btn-primary w-full">Log in to book</Link>
                    <p className="mt-3 text-center text-sm text-muted">Your choice is saved. You come straight back here after logging in.</p>
                  </>
                ) : (
                  <button type="button" className="btn btn-primary w-full" onClick={confirmBooking} disabled={isSubmitting}>
                    {isSubmitting ? 'Confirming...' : 'Confirm booking'}
                  </button>
                )}
              </div>
            </>
          )}
        </aside>
      </div>

      {/* Phones: bar at the bottom while a time is chosen */}
      {selectedSlot && selectedItem && !confirmed && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-line bg-navy-900/95 px-4 py-3 backdrop-blur min-[1000px]:hidden">
          <div>
            <strong className="block text-[0.95rem]">{formatDateShort(date)}, {selectedSlot.startTime}</strong>
            <span className="text-sm text-muted">{selectedItem.name}, {formatPrice(priceOf(type, selectedItem))}</span>
          </div>
          <button type="button" className="btn btn-primary btn-small" onClick={() => summaryRef.current?.scrollIntoView({ behavior: 'smooth' })}>
            Review booking
          </button>
        </div>
      )}
    </div>
  );
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex justify-between gap-3 text-[0.97rem]">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}
