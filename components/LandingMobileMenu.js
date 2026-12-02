'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function LandingMobileMenu() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="lp-mobile-menu">
      <button
        className="lp-menu-toggle"
        type="button"
        aria-label={isOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={isOpen}
        aria-controls="mobile-navigation"
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="lp-menu-icon" aria-hidden="true"><i></i><i></i><i></i></span>
      </button>
      <nav
        className={`lp-mobile-nav${isOpen ? ' is-open' : ''}`}
        id="mobile-navigation"
        aria-label="Main"
        aria-hidden={!isOpen}
        onClick={() => setIsOpen(false)}
      >
        <a className="lp-navlink" href="#how">How it works</a>
        <Link className="btn" href="/dashboard">Dashboard</Link>
        <Link className="btn btn-primary" href="/s/?slug=sweet-bakery">Try the demo shop</Link>
      </nav>
    </div>
  );
}
