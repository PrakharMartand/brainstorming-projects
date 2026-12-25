import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { SITE } from '../lib/config';
import { useSaved } from '../lib/store';
import { IconGithub, IconMoon, IconSun } from './Icons';

type Theme = 'light' | 'dark';

function initialTheme(): Theme {
  const stored = localStorage.getItem('mr.theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function Layout({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const saved = useSaved();
  const savedCount = Object.keys(saved).length;
  const { pathname } = useLocation();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('mr.theme', theme);
  }, [theme]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="bar">
        <div className="wrap">
          <Link to="/" className="mark">Maths Rediscovered</Link>
          <nav aria-label="Main">
            <NavLink to="/" end>Today</NavLink>
            <NavLink to="/archive" className={({ isActive }) => (isActive || pathname.startsWith('/t/') ? 'active' : '')}>Collection</NavLink>
            <NavLink to="/saved">Saved{savedCount > 0 && <span className="count" key={savedCount}>{savedCount}</span>}</NavLink>
            <NavLink to="/about">About</NavLink>
          </nav>
          <button className="theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
            {theme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
          </button>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="foot">
        <div className="wrap">
          <p><b>Maths Rediscovered</b> The theorems behind language models, markets and game engines, each with a proof, its history and an object to turn over in your hands.</p>
          <ul>
            <li><Link to="/">Today’s findings</Link></li>
            <li><Link to="/archive">The collection</Link></li>
            <li><Link to="/saved">Saved</Link></li>
            <li><Link to="/about">How it works</Link></li>
          </ul>
          <ul>
            <li><a href={`${SITE.repoUrl}/tree/HEAD/${SITE.appDir}`} target="_blank" rel="noreferrer"><IconGithub size={14} /> Source code</a></li>
            <li><a href={`${SITE.repoUrl}/issues?q=label%3A${SITE.submissionLabel}`} target="_blank" rel="noreferrer">Findings under review</a></li>
          </ul>
        </div>
      </footer>
    </>
  );
}
