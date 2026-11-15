// Footer shown on every page
import { Link } from 'react-router';
import { Logo } from './ui';
import { useWallet } from '../context/WalletContext';

export default function Footer() {
  const { config } = useWallet();

  return (
    <footer className="mt-10 border-t border-line bg-navy-900 text-[0.95rem] text-muted">
      <div className="page grid gap-8 py-12 md:grid-cols-[2fr_1fr_1fr] md:py-14">
        <div>
          <Logo />
          <p className="mt-3.5 max-w-[38ch]">
            Pools, courts, pitches and coaches in one place. Every booking can be recorded on Polygon as public proof.
          </p>
        </div>
        <div>
          <h4 className="mb-3 font-semibold text-ink">Explore</h4>
          <ul className="grid gap-1.5">
            <li><Link className="text-muted no-underline hover:text-teal" to="/facilities">Facilities</Link></li>
            <li><Link className="text-muted no-underline hover:text-teal" to="/trainers">Trainers</Link></li>
            <li><Link className="text-muted no-underline hover:text-teal" to="/booking">Book a session</Link></li>
            <li><Link className="text-muted no-underline hover:text-teal" to="/my-bookings">My bookings</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 font-semibold text-ink">Visit us</h4>
          <ul className="grid gap-1.5">
            <li>12 Harbour Street</li>
            <li>Open daily 06:00 to 22:00</li>
            {config && <li className="text-polygon">Bookings on {config.chainName}</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-4 text-sm">
        <div className="page">© {new Date().getFullYear()} SportSpace. A university web development project.</div>
      </div>
    </footer>
  );
}
