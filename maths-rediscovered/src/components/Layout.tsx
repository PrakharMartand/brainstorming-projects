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
      <header className="masthead">
        <div className="container masthead-inner">
          <Link to="/" className="brand" aria-label="Maths Rediscovered — home">
            <span className="brand-mark">Maths <em>Rediscovered</em></span>
            <span className="brand-sub">An archive of working theorems</span>
          </Link>
          <nav className="nav" aria-label="Primary">
            <NavLink to="/" end>
              <span className="nav-label-long">Today's findings</span>
              <span className="nav-label-short">Today</span>
            </NavLink>
            <NavLink to="/archive">Archive</NavLink>
            <NavLink to="/saved">
              Saved{savedCount > 0 && <span className="count">{savedCount}</span>}
            </NavLink>
            <NavLink to="/about">About</NavLink>
          </nav>
          <button
            className="icon-btn"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title="Toggle theme"
          >
            {theme === 'dark' ? <IconSun /> : <IconMoon />}
          </button>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="footer">
        <div className="container footer-grid">
          <div>
            <div className="brand-mark" style={{ fontSize: 18, color: 'var(--ink)' }}>
              Maths <em>Rediscovered</em>
            </div>
            <p style={{ maxWidth: '46ch' }}>
              A curated library of the theorems that quietly run modern AI, markets and game-playing systems — each with
              its history, a proof, a live diagram and primary references.
            </p>
          </div>
          <div>
            <h4>Library</h4>
            <ul>
              <li><Link to="/archive">Full catalogue</Link></li>
              <li><Link to="/">Today's findings</Link></li>
              <li><Link to="/saved">Your saved items</Link></li>
            </ul>
          </div>
          <div>
            <h4>Project</h4>
            <ul>
              <li><Link to="/about">How curation works</Link></li>
              <li>
                <a href={`${SITE.repoUrl}/tree/HEAD/${SITE.appDir}`} target="_blank" rel="noreferrer">
                  <IconGithub size={12} /> Source on GitHub
                </a>
              </li>
              <li>
                <a href={`${SITE.repoUrl}/issues?q=label%3A${SITE.submissionLabel}`} target="_blank" rel="noreferrer">
                  Review queue
                </a>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </>
  );
}
