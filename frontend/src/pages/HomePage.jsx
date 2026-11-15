// Homepage: hero, sport categories, how it works
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiRequest } from '../api';
import { useWallet } from '../context/WalletContext';

const unsplash = (id, width) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=70`;

const CATEGORIES = [
  { key: 'swimming', name: 'Swimming', image: unsplash('1530549387789-4c1017266635', 700), alt: 'Swimmer doing butterfly in a pool lane' },
  { key: 'basketball', name: 'Basketball', image: unsplash('1546519638-68e109498ffc', 700), alt: 'Basketball dropping through a hoop' },
  { key: 'football', name: 'Football', image: unsplash('1574629810360-7efbbe195018', 700), alt: 'Football on artificial grass' },
  { key: 'tennis', name: 'Tennis', image: unsplash('1622279457486-62dcc4a431d6', 700), alt: 'Tennis player serving on a court' }
];

const STEPS = [
  { title: 'Pick a place or a coach', text: 'Choose a pool lane, court, pitch or personal trainer. Prices are shown up front.', color: 'border-t-teal' },
  { title: 'Choose a day and time', text: "See live availability for the next two weeks. Taken and past slots can't be selected.", color: 'border-t-blue' },
  { title: 'Confirm and record', text: 'Log in, confirm, and save public proof of your booking on Polygon with your wallet.', color: 'border-t-polygon' }
];

export default function HomePage() {
  const [facilities, setFacilities] = useState([]);
  const [trainerCount, setTrainerCount] = useState(null);
  const { config } = useWallet();

  // Live numbers from the API (the page still works if this fails)
  useEffect(() => {
    Promise.all([apiRequest('/api/facilities'), apiRequest('/api/trainers')])
      .then(([facilityList, trainerList]) => {
        setFacilities(facilityList);
        setTrainerCount(trainerList.length);
      })
      .catch(() => {});
  }, []);

  function countText(category) {
    if (facilities.length === 0) return 'Browse places';
    const count = facilities.filter((f) => f.category === category).length;
    return count + (count === 1 ? ' place to book' : ' places to book');
  }

  return (
    <>
      {/* Hero */}
      <section
        className="relative flex min-h-[min(88vh,760px)] items-end bg-navy-900 bg-cover bg-[center_40%]"
        style={{
          backgroundImage: `linear-gradient(90deg, rgba(6,18,41,.94) 0%, rgba(6,18,41,.7) 45%, rgba(6,18,41,.15) 100%),
            linear-gradient(0deg, #061229 0%, rgba(6,18,41,0) 35%), url('${unsplash('1600965962361-9035dbfd1c50', 1800)}')`
        }}
      >
        <div className="page pb-[88px] pt-[120px]">
          <h1 className="mb-6 max-w-[9ch] text-[clamp(3.6rem,11vw,8.2rem)] leading-[0.88] tracking-[-0.01em]">
            Find Your Place to Play
          </h1>
          <p className="mb-8 max-w-[34ch] text-[clamp(1.1rem,2vw,1.3rem)] text-[#c9d7ee]">
            Discover sports facilities and book your next session in seconds.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/facilities" className="btn btn-primary">Explore Facilities</Link>
            <Link to="/booking?type=trainer" className="btn btn-secondary">Book a trainer</Link>
          </div>
          <div className="mt-12 flex flex-wrap gap-x-7 gap-y-4 text-[0.95rem] text-muted">
            {facilities.length > 0 && (
              <div><strong className="block font-display text-[1.6rem] leading-tight text-ink">{facilities.length} facilities</strong>pools, courts and a pitch</div>
            )}
            {trainerCount !== null && (
              <div><strong className="block font-display text-[1.6rem] leading-tight text-ink">{trainerCount} coaches</strong>for one-to-one sessions</div>
            )}
            {config && (
              <div><strong className="block font-display text-[1.6rem] leading-tight text-polygon">{config.chainName}</strong>bookings recorded on-chain</div>
            )}
          </div>
        </div>
      </section>
      <div className="page"><div className="lane-rope" /></div>

      {/* Categories */}
      <section className="page py-[72px]">
        <div className="mb-9 max-w-[640px]">
          <h2 className="mb-3 text-[clamp(2rem,4vw,2.75rem)]">What do you want to play?</h2>
          <p className="text-lg text-muted">Olympic lanes for training, a warm pool for learning, and courts and pitches for game night.</p>
        </div>
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-5">
          {CATEGORIES.map((category) => (
            <Link
              key={category.key}
              to={'/facilities?category=' + category.key}
              className="group relative isolate flex aspect-[3/4] items-end overflow-hidden rounded-[26px] bg-navy-800 text-ink no-underline"
            >
              <img src={category.image} alt={category.alt} className="absolute inset-0 -z-20 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              <span className="absolute inset-0 -z-10 bg-gradient-to-b from-transparent from-35% to-navy-950/90" />
              <div className="w-full p-5">
                <h3 className="text-[clamp(1.6rem,3vw,2.1rem)]">{category.name}</h3>
                <p className="text-sm text-[#c9d7ee]">{countText(category.key)}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="page pb-[72px]">
        <div className="mb-9 max-w-[640px]">
          <h2 className="mb-3 text-[clamp(2rem,4vw,2.75rem)]">How it works</h2>
          <p className="text-lg text-muted">Three steps from browsing to being on court.</p>
        </div>
        <ol className="grid gap-4 md:grid-cols-3 md:gap-6">
          {STEPS.map((step, index) => (
            <li key={step.title} className={'rounded-2xl border border-line border-t-4 bg-navy-900 px-6 pb-6 pt-7 ' + step.color}>
              <div className="mb-2 font-display text-[3.6rem] font-bold leading-none text-navy-700">{index + 1}</div>
              <h3 className="mb-2 text-2xl">{step.title}</h3>
              <p className="text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Call to action */}
      <section className="page pb-[72px]">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-[26px] border border-line bg-[linear-gradient(120deg,rgba(47,216,200,.16),rgba(61,139,253,.16))] p-7 sm:p-10">
          <div>
            <h2 className="mb-1.5 text-[clamp(2rem,4vw,2.75rem)]">Want someone in your corner?</h2>
            <p className="text-muted">Book a one-hour session with a swimming, tennis or basketball coach.</p>
          </div>
          <Link to="/trainers" className="btn btn-primary">Meet the trainers</Link>
        </div>
      </section>
    </>
  );
}
