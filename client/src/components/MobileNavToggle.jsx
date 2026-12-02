import React, { useEffect, useState } from 'react';

/**
 * Off-canvas navigation control for the customer dashboard and the owner panel.
 * It toggles a `nav-open` class on <body>; premium.css turns the sidebar into a
 * slide-in drawer below 980px. No dependency on the parent shell's own state.
 */
export default function MobileNavToggle({ label = 'Open navigation' }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.classList.toggle('nav-open', open);
    return () => document.body.classList.remove('nav-open');
  }, [open]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onClick = (event) => {
      // Any real navigation inside the drawer closes it again.
      const link = event.target.closest && event.target.closest('a');
      if (link && link.closest('.app-side')) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onClick);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        className={`nav-toggle ${open ? 'is-open' : ''}`}
        aria-expanded={open}
        aria-label={open ? 'Close navigation' : label}
        onClick={() => setOpen((value) => !value)}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      <button
        type="button"
        className={`nav-backdrop ${open ? 'show' : ''}`}
        aria-label="Close navigation"
        tabIndex={-1}
        onClick={() => setOpen(false)}
      />
    </>
  );
}
