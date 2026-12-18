import React, { useEffect, useState } from 'react';
import { ArrowRight, Sliders, Trophy } from 'lucide-react';
import type { NavTab } from './Navbar';
import { SOW_LOGO_URL, type BrandPromotion, type SiteConfig } from '../types';
import { ACCENT_THEMES } from '../utils/theme';

interface HeroSectionProps {
  playerCount: number;
  activeTournamentCount: number;
  completedMatchCount: number;
  topElo: number;
  activeBrand: BrandPromotion;
  onSelectBrand: (brand: BrandPromotion) => void;
  onNavigate: (tab: NavTab) => void;
  onPrimaryAction: () => void;
  isSignedIn: boolean;
  isAdmin: boolean;
  onOpenCustomizer: () => void;
  config: SiteConfig;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  playerCount,
  activeTournamentCount,
  completedMatchCount,
  topElo,
  activeBrand,
  onSelectBrand,
  onNavigate,
  onPrimaryAction,
  isSignedIn,
  isAdmin,
  onOpenCustomizer,
  config,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const theme = ACCENT_THEMES[config.accentTheme];

  useEffect(() => {
    setImgFailed(false);
  }, [config.heroImageUrl, activeBrand]);

  const heroSrc =
    activeBrand === 'sow'
      ? SOW_LOGO_URL
      : config.heroImageUrl.trim() || '/src/assets/images/hero_wwe_arena_1797402370959.jpg';

  return (
    <section className="border-b border-white/10">
      <div className="max-w-7xl mx-auto px-6 pt-8 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left editorial proposition */}
          <div className="lg:col-span-6 flex flex-col justify-center py-4 space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <div
                role="tablist"
                aria-label="Promotion brand tab"
                className="inline-flex items-center p-1 rounded-lg bg-[#12151B] border border-white/10"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeBrand === 'pwr'}
                  onClick={() => onSelectBrand('pwr')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    activeBrand === 'pwr'
                      ? theme.activeSegment
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  PWR · Pro Wrestling Republic
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeBrand === 'sow'}
                  onClick={() => onSelectBrand('sow')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    activeBrand === 'sow'
                      ? theme.activeSegment
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  SOW · SOW Wrestling
                </button>
              </div>
            </div>

            <p className={`text-sm font-medium tracking-wide ${theme.highlightText}`}>
              {config.heroKicker}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.02] text-balance">
              {config.heroTitle}
            </h1>
            <p className="text-base text-gray-300 leading-relaxed max-w-xl">
              {config.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onPrimaryAction}
                className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.primaryBtn}`}
              >
                <span>{isSignedIn ? config.heroCtaSignedIn : config.heroCtaSignedOut}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('leaderboards')}
                className="px-4 py-3 text-sm font-medium text-gray-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                View Power Rankings
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenCustomizer}
                  className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-medium text-white border border-white/20 hover:border-white/40 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Sliders className="w-4 h-4" />
                  <span>Customize Site</span>
                </button>
              )}
            </div>
          </div>

          {/* Right 16:9 focal arena / promotion logo visual */}
          <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-white/10 bg-[#12151B] min-h-[260px] lg:min-h-[340px]">
            {!imgFailed ? (
              <img
                src={heroSrc}
                alt={
                  activeBrand === 'sow'
                    ? 'SOW Wrestling metallic emblem on crimson camouflage backdrop'
                    : 'Pro wrestling esports arena with illuminated ring under stadium spotlights'
                }
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover lg:h-full"
              />
            ) : (
              <div className="w-full h-full min-h-[260px] bg-gradient-to-br from-[#181C24] via-[#12151B] to-[#090B0E] flex flex-col items-center justify-center p-8 text-center">
                <Trophy className="w-12 h-12 text-amber-500 mb-3" />
                <span className="font-display text-2xl font-bold text-white">
                  {config.brandName} Main Event Arena
                </span>
              </div>
            )}
            <div
              className={`absolute inset-0 pointer-events-none ${
                activeBrand === 'sow'
                  ? 'bg-gradient-to-t from-[#090B0E]/85 via-transparent to-transparent'
                  : 'bg-gradient-to-t from-[#090B0E]/90 via-[#090B0E]/30 to-transparent'
              }`}
              aria-hidden="true"
            />
            <div className="absolute bottom-5 left-6 right-6 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-gray-300">
                  {config.heroBannerCaption}
                </p>
                <p className="font-display text-2xl font-bold text-white tracking-tight">
                  {config.heroBannerTitle}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column KPI strip below hero split */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 border border-white/10 bg-[#12151B] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-white/10">
          <div className="px-6 py-4">
            <p className="text-xs text-gray-400">{config.kpiRosterLabel}</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
              {playerCount}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-gray-400">{config.kpiTournamentsLabel}</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
              {activeTournamentCount}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-gray-400">{config.kpiMatchesLabel}</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
              {completedMatchCount}
            </p>
          </div>
          <div className="px-6 py-4">
            <p className="text-xs text-gray-400">{config.kpiTopEloLabel}</p>
            <p className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${theme.highlightText}`}>
              {topElo}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
