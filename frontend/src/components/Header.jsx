// Navigation bar shown on every page
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { Logo } from './ui';
import WalletButton from './WalletButton';

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/facilities', label: 'Facilities' },
  { to: '/trainers', label: 'Trainers' },
  { to: '/my-bookings', label: 'My Bookings' }
];

// Tailwind classes for a nav link (active = current page)
function linkClass({ isActive }) {
  return 'rounded-full px-3.5 py-2 font-medium no-underline transition-colors max-[900px]:rounded-xl max-[900px]:py-3 ' +
    (isActive ? 'bg-navy-700 text-ink' : 'text-muted hover:bg-navy-800 hover:text-ink');
}

export default function Header() {
  const { user, isAdmin, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    setMenuOpen(false);
    navigate('/');
  }

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b border-line/60 bg-navy-950/80 backdrop-blur-md">
      <div className="page flex h-[70px] items-center justify-between gap-4">
        <Logo />

        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-navy-800 min-[901px]:hidden"
          aria-label="Open menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>

        <nav
          aria-label="Main"
          className={
            'items-center gap-1 min-[901px]:flex ' +
            (menuOpen
              ? 'absolute inset-x-0 top-[70px] flex flex-col items-stretch border-b border-line bg-navy-950 px-4 pb-5 pt-3'
              : 'hidden')
          }
        >
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === '/'} className={linkClass} onClick={closeMenu}>
              {link.label}
            </NavLink>
          ))}

          {user ? (
            <div className="flex items-center gap-1 border-line max-[900px]:mt-2 max-[900px]:flex-col max-[900px]:items-stretch max-[900px]:border-t max-[900px]:pt-3 min-[901px]:ml-2 min-[901px]:border-l min-[901px]:pl-3">
              {isAdmin && <NavLink to="/admin" className={linkClass} onClick={closeMenu}>Admin</NavLink>}
              <WalletButton />
              <span className="px-2 text-sm font-semibold max-[900px]:px-3.5 max-[900px]:pt-2">{user.name.split(' ')[0]}</span>
              <button type="button" onClick={handleLogout} className="cursor-pointer rounded-full px-3.5 py-2 text-left font-medium text-muted hover:bg-navy-800 hover:text-ink">
                Log out
              </button>
            </div>
          ) : (
            <NavLink to="/login" onClick={closeMenu} className="btn btn-primary btn-small min-[901px]:ml-2 max-[900px]:mt-2">
              Log in
            </NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}
