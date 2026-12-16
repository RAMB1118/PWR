import React from 'react';
import type { User } from 'firebase/auth';
import type { SiteConfig } from '../types';
import { ACCENT_THEMES } from '../utils/theme';

export type NavTab = 'tournaments' | 'matches' | 'leaderboards' | 'career';

interface NavbarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: User | null;
  onSignIn: () => void;
  onOpenCreateMatch: () => void;
  config: SiteConfig;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  user,
  onSignIn,
  onOpenCreateMatch,
  config,
}) => {
  const theme = ACCENT_THEMES[config.accentTheme];

  const navItems: { id: NavTab; label: string }[] = [
    { id: 'tournaments', label: config.navTournamentsLabel },
    { id: 'matches', label: config.navMatchesLabel },
    { id: 'leaderboards', label: config.navRankingsLabel },
    { id: 'career', label: config.navCareerLabel },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#090B0E]/95 backdrop-blur border-b border-white/10">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('tournaments')}
          className="font-display text-2xl font-bold tracking-wider text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded"
        >
          {config.brandName}
        </button>

        {/* Zone 2: 4 single-line text nav links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-8">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded ${
                  isActive
                    ? `text-white after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-0.5 ${theme.navUnderline}`
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onOpenCreateMatch}
              className={`px-4 py-2 text-sm font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.primaryBtn}`}
            >
              Issue Challenge
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className={`px-4 py-2 text-sm font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.primaryBtn}`}
            >
              Sign In
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-white/10 px-4 py-2 flex items-center justify-between gap-2 overflow-x-auto"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-2 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive ? theme.mobileNavActive : 'text-gray-400'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
