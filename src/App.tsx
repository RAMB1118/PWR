import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  DEFAULT_SITE_CONFIG,
  type MatchRecord,
  type PlayerProfile,
  type SiteConfig,
  type Tournament,
} from './types';
import {
  ensurePlayerAccount,
  isUserAdmin,
  seedDemoLeague,
} from './services/leagueService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar, type NavTab } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { TournamentsView } from './components/TournamentsView';
import { MatchesView } from './components/MatchesView';
import { LeaderboardsView } from './components/LeaderboardsView';
import { CareerView } from './components/CareerView';
import { SiteCustomizerModal } from './components/SiteCustomizerModal';

function LeagueShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('tournaments');
  const [showCreateMatchModal, setShowCreateMatchModal] = useState(false);
  const [showCustomizer, setShowCustomizer] = useState(false);

  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);

  const [loadingPlayers, setLoadingPlayers] = useState(true);
  const [loadingTournaments, setLoadingTournaments] = useState(true);
  const [loadingMatches, setLoadingMatches] = useState(true);

  const [authError, setAuthError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [demoSeeded, setDemoSeeded] = useState(false);

  const mainSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await ensurePlayerAccount(nextUser);
        } catch (err) {
          setAuthError(
            err instanceof Error ? err.message : 'Unable to initialize player profile.'
          );
        }
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    document.title = `${siteConfig.brandName} — ${siteConfig.brandFullName}`;
  }, [siteConfig.brandName, siteConfig.brandFullName]);

  useEffect(() => {
    if (!authReady) return;

    const unsubConfig = onSnapshot(
      doc(db, 'siteConfig', 'main'),
      (snap) => {
        if (snap.exists()) {
          setSiteConfig({
            ...DEFAULT_SITE_CONFIG,
            ...(snap.data() as Partial<SiteConfig>),
          });
        } else {
          setSiteConfig(DEFAULT_SITE_CONFIG);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'siteConfig/main');
      }
    );

    const playersQuery = query(
      collection(db, 'players'),
      where('visibility', '==', 'public'),
      limit(100)
    );
    const unsubPlayers = onSnapshot(
      playersQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PlayerProfile, 'id'>),
        }));
        setPlayers(list);
        setLoadingPlayers(false);
      },
      (error) => {
        setLoadingPlayers(false);
        handleFirestoreError(error, OperationType.LIST, 'players');
      }
    );

    const tournamentsQuery = query(
      collection(db, 'tournaments'),
      where('visibility', '==', 'public'),
      limit(50)
    );
    const unsubTournaments = onSnapshot(
      tournamentsQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Tournament, 'id'>),
          }))
          .sort((a, b) => {
            const aTime = a.createdAt?.toMillis() || 0;
            const bTime = b.createdAt?.toMillis() || 0;
            return bTime - aTime;
          });
        setTournaments(list);
        setLoadingTournaments(false);
      },
      (error) => {
        setLoadingTournaments(false);
        handleFirestoreError(error, OperationType.LIST, 'tournaments');
      }
    );

    const matchesQuery = query(
      collection(db, 'matches'),
      where('visibility', '==', 'public'),
      limit(100)
    );
    const unsubMatches = onSnapshot(
      matchesQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MatchRecord, 'id'>),
          }))
          .sort((a, b) => {
            const aTime = a.createdAt?.toMillis() || 0;
            const bTime = b.createdAt?.toMillis() || 0;
            return bTime - aTime;
          });
        setMatches(list);
        setLoadingMatches(false);
      },
      (error) => {
        setLoadingMatches(false);
        handleFirestoreError(error, OperationType.LIST, 'matches');
      }
    );

    void (async () => {
      try {
        const seedDoc = await getDoc(doc(db, 'leagueMeta', 'seed_wwe_v1'));
        if (seedDoc.exists()) setDemoSeeded(true);
      } catch {
        // Ignore non-fatal sentinel read check
      }
    })();

    return () => {
      unsubConfig();
      unsubPlayers();
      unsubTournaments();
      unsubMatches();
    };
  }, [authReady]);

  const playersById = useMemo(() => {
    const map: Record<string, PlayerProfile> = {};
    for (const p of players) {
      map[p.uid] = p;
    }
    return map;
  }, [players]);

  const myProfile = user ? playersById[user.uid] || null : null;
  const admin = isUserAdmin(user);

  const activeTournamentCount = tournaments.filter((t) => t.status !== 'completed').length;
  const completedMatchCount = matches.filter((m) => m.status === 'completed').length;
  const topElo = players.reduce((max, p) => (p.elo > max ? p.elo : max), 1200);

  function navigateTo(tab: NavTab) {
    setActiveTab(tab);
    mainSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function handleSignIn() {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.'
      );
    }
  }

  async function handleSignOut() {
    await signOutUser();
  }

  async function handleSeedDemo() {
    if (!user) {
      await handleSignIn();
      return;
    }
    const profile = myProfile || (await ensurePlayerAccount(user));
    setSeeding(true);
    setAuthError(null);
    try {
      await seedDemoLeague(user, profile);
      setDemoSeeded(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to seed starter league.');
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#090B0E] text-[#F3F4F6]">
      <Navbar
        activeTab={activeTab}
        onSelectTab={navigateTo}
        user={user}
        onSignIn={handleSignIn}
        onOpenCreateMatch={() => {
          setActiveTab('matches');
          setShowCreateMatchModal(true);
        }}
        config={siteConfig}
      />

      {siteConfig.announcementText.trim().length > 0 && (
        <div className="border-b border-white/10 bg-[#12151B]">
          <div className="max-w-7xl mx-auto px-6 py-2.5 text-xs text-center text-gray-200 font-medium">
            {siteConfig.announcementText}
          </div>
        </div>
      )}

      {authError && (
        <div className="max-w-7xl mx-auto w-full px-6 pt-4">
          <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-950/30 text-sm text-red-200 flex items-center justify-between gap-4">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="text-xs text-red-300 hover:text-white whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        <HeroSection
          playerCount={players.length}
          activeTournamentCount={activeTournamentCount}
          completedMatchCount={completedMatchCount}
          topElo={topElo}
          onNavigate={navigateTo}
          onPrimaryAction={() => (user ? navigateTo('tournaments') : handleSignIn())}
          isSignedIn={Boolean(user)}
          isAdmin={admin}
          onOpenCustomizer={() => setShowCustomizer(true)}
          config={siteConfig}
        />

        <div ref={mainSectionRef}>
          {activeTab === 'tournaments' && (
            <TournamentsView
              tournaments={tournaments}
              matches={matches}
              loading={loadingTournaments}
              myProfile={myProfile}
              isAdmin={admin}
              onRequireAuth={handleSignIn}
              onGoToMatches={() => navigateTo('matches')}
              onSeedDemo={!demoSeeded ? handleSeedDemo : undefined}
              seeding={seeding}
            />
          )}

          {activeTab === 'matches' && (
            <MatchesView
              matches={matches}
              playersById={playersById}
              loading={loadingMatches}
              myProfile={myProfile}
              isAdmin={admin}
              onRequireAuth={handleSignIn}
              showCreateModal={showCreateMatchModal}
              onSetShowCreateModal={setShowCreateMatchModal}
            />
          )}

          {activeTab === 'leaderboards' && (
            <LeaderboardsView
              players={players}
              tournaments={tournaments}
              loading={loadingPlayers}
              myUid={user?.uid}
            />
          )}

          {activeTab === 'career' && (
            <CareerView
              user={user}
              myProfile={myProfile}
              matches={matches}
              isAdmin={admin}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onSeedDemo={handleSeedDemo}
              onOpenCustomizer={() => setShowCustomizer(true)}
              seeding={seeding}
              demoSeeded={demoSeeded}
            />
          )}
        </div>
      </main>

      {admin && user && (
        <SiteCustomizerModal
          open={showCustomizer}
          onClose={() => setShowCustomizer(false)}
          config={siteConfig}
          adminUid={user.uid}
          players={players}
          tournaments={tournaments}
          matches={matches}
        />
      )}

      <footer className="border-t border-white/10 mt-12">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
          <div className="flex items-center gap-4">
            <span className="font-display text-base font-bold tracking-wider text-white">
              {siteConfig.brandName}
            </span>
            <span>{siteConfig.footerTagline}</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigateTo('tournaments')}
              className="hover:text-gray-300 transition-colors"
            >
              {siteConfig.navTournamentsLabel}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('matches')}
              className="hover:text-gray-300 transition-colors"
            >
              {siteConfig.navMatchesLabel}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('leaderboards')}
              className="hover:text-gray-300 transition-colors"
            >
              {siteConfig.navRankingsLabel}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LeagueShell />
    </ErrorBoundary>
  );
}
