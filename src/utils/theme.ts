import type { AccentTheme } from '../types';

export interface ThemeTokens {
  label: string;
  primaryBtn: string;
  activeSegment: string;
  navUnderline: string;
  mobileNavActive: string;
  cardSelectedBorder: string;
  highlightText: string;
  focusBorder: string;
}

export const ACCENT_THEMES: Record<AccentTheme, ThemeTokens> = {
  crimson: {
    label: 'Championship Crimson',
    primaryBtn: 'bg-red-600 hover:bg-red-500 focus-visible:ring-red-400',
    activeSegment: 'bg-red-600 text-white',
    navUnderline: 'after:bg-red-600',
    mobileNavActive: 'text-red-400 border-b-2 border-red-500',
    cardSelectedBorder: 'border-red-500/70',
    highlightText: 'text-amber-400',
    focusBorder: 'focus:border-red-500',
  },
  gold: {
    label: 'World Heavyweight Gold',
    primaryBtn: 'bg-amber-600 hover:bg-amber-500 focus-visible:ring-amber-400',
    activeSegment: 'bg-amber-600 text-white',
    navUnderline: 'after:bg-amber-500',
    mobileNavActive: 'text-amber-400 border-b-2 border-amber-500',
    cardSelectedBorder: 'border-amber-500/70',
    highlightText: 'text-amber-400',
    focusBorder: 'focus:border-amber-500',
  },
  cobalt: {
    label: 'SmackDown Cobalt',
    primaryBtn: 'bg-blue-600 hover:bg-blue-500 focus-visible:ring-blue-400',
    activeSegment: 'bg-blue-600 text-white',
    navUnderline: 'after:bg-blue-500',
    mobileNavActive: 'text-blue-400 border-b-2 border-blue-500',
    cardSelectedBorder: 'border-blue-500/70',
    highlightText: 'text-blue-400',
    focusBorder: 'focus:border-blue-500',
  },
  emerald: {
    label: 'Arena Emerald',
    primaryBtn: 'bg-emerald-600 hover:bg-emerald-500 focus-visible:ring-emerald-400',
    activeSegment: 'bg-emerald-600 text-white',
    navUnderline: 'after:bg-emerald-500',
    mobileNavActive: 'text-emerald-400 border-b-2 border-emerald-500',
    cardSelectedBorder: 'border-emerald-500/70',
    highlightText: 'text-emerald-400',
    focusBorder: 'focus:border-emerald-500',
  },
};
