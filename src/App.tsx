import React, { useEffect, useState } from 'react';
import {
  Bell,
  Cloud,
  CloudOff,
  History,
  LogIn,
  LogOut,
  Moon,
  PhoneCall,
  Search,
  ShieldBan,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { BlockerView } from './components/BlockerView';
import { CallScreenerModal } from './components/CallScreenerModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryUpdatesView } from './components/HistoryUpdatesView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PrivacyVaultView } from './components/PrivacyVaultView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SearchLookupView } from './components/SearchLookupView';
import { useCallerShield } from './hooks/useCallerShield';

type ActiveTab = 'pencarian' | 'pemblokir' | 'riwayat' | 'privasi';

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'pencarian', label: 'Pencarian', icon: Search },
  { id: 'pemblokir', label: 'Pemblokir', icon: ShieldBan },
  { id: 'riwayat', label: 'Riwayat', icon: History },
  { id: 'privasi', label: 'Privasi', icon: ShieldCheck },
];

function JagaKontakWorkspace() {
  const shield = useCallerShield();
  const [activeTab, setActiveTab] = useState<ActiveTab>('pencarian');
  const [screenerOpen, setScreenerOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('jagakontak_theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('jagakontak_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('jagakontak_theme', 'light');
    }
  }, [darkMode]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single text element Brand wordmark */}
          <a
            href="#pencarian"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('pencarian');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white"
          >
            JagaKontak
          </a>

          {/* Zone 2: 4 concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'border-b-2 border-blue-700 font-semibold text-slate-900 dark:border-blue-400 dark:text-white'
                    : 'hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action button */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setScreenerOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Uji Panggilan
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Container */}
      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6 pb-24 sm:px-6 lg:pb-8">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col justify-between gap-6 lg:flex">
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Real Sync & Protection Summary */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Status Perlindungan
              </div>
              <dl className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    {shield.isOnline ? (
                      <Cloud className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                    ) : (
                      <CloudOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    )}
                    <span>Sinkronisasi</span>
                  </dt>
                  <dd className="font-medium text-slate-900 dark:text-white">
                    {!shield.isOnline
                      ? 'Offline'
                      : shield.user
                      ? 'Cloud Aktif'
                      : 'Lokal'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Daftar Blokir</dt>
                  <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {shield.blockedNumbers.length} nomor
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Basis Data Lokal</dt>
                  <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {shield.directory.length} entri
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Enkripsi Brankas</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">
                    {shield.vaultUnlocked ? 'Terbuka' : 'Terkunci'}
                  </dd>
                </div>
              </dl>

              {shield.pushPermission !== 'granted' && (
                <button
                  type="button"
                  onClick={shield.enablePushNotifications}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Bell className="h-3.5 w-3.5" />
                  Aktifkan Notifikasi Push
                </button>
              )}
            </div>
          </div>

          {/* Account, Theme & PWA Controls */}
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            {shield.user ? (
              <div>
                <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                  {shield.user.displayName || 'Pengguna JagaKontak'}
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {shield.user.email}
                </div>
                <button
                  type="button"
                  onClick={shield.logout}
                  disabled={shield.authBusy}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={shield.signInWithGoogle}
                disabled={shield.authBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                <LogIn className="h-3.5 w-3.5" />
                {shield.authBusy ? 'Menghubungkan...' : 'Masuk Google (Cloud Sync)'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {darkMode ? 'Mode Terang' : 'Mode Gelap'}
            </button>

            <PWAInstallButton />
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="min-w-0 flex-1 space-y-4">
          {/* Compact Mobile Quick Account Bar (visible below lg) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 lg:hidden dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs">
              {shield.isOnline ? (
                <Cloud className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
              ) : (
                <CloudOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              )}
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {shield.user ? shield.user.email : 'Mode Lokal (Offline Siap)'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                aria-label="Ubah tema tampilan"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
              {shield.user ? (
                <button
                  type="button"
                  onClick={shield.logout}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Keluar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={shield.signInWithGoogle}
                  className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  Masuk Cloud
                </button>
              )}
            </div>
          </div>

          {shield.isLoadingData ? (
            <div className="space-y-4">
              <div className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
              <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
            </div>
          ) : (
            <>
              {activeTab === 'pencarian' && (
                <SearchLookupView
                  directory={shield.directory}
                  blockedNumbers={shield.blockedNumbers}
                  maskNumbers={shield.settings.privacyMaskLogs}
                  onSearch={shield.searchDirectory}
                  onBlockNumber={shield.blockNumber}
                  onUnblockNumber={shield.unblockNumber}
                  onSubmitTag={shield.submitCallerTag}
                  onOpenScreener={() => setScreenerOpen(true)}
                />
              )}

              {activeTab === 'pemblokir' && (
                <BlockerView
                  blockedNumbers={shield.blockedNumbers}
                  settings={shield.settings}
                  vaultUnlocked={shield.vaultUnlocked}
                  unlockedNotesMap={shield.unlockedNotesMap}
                  onUpdateSettings={shield.updateSettings}
                  onBlockNumber={shield.blockNumber}
                  onUnblockNumber={shield.unblockNumber}
                  onNavigatePrivacy={() => setActiveTab('privasi')}
                />
              )}

              {activeTab === 'riwayat' && (
                <HistoryUpdatesView
                  callLogs={shield.callLogs}
                  dbUpdates={shield.dbUpdates}
                  directoryCount={shield.directory.length}
                  lastDbCheckAt={shield.lastDbCheckAt}
                  pushPermission={shield.pushPermission}
                  settings={shield.settings}
                  vaultUnlocked={shield.vaultUnlocked}
                  unlockedNotesMap={shield.unlockedNotesMap}
                  onEnablePush={shield.enablePushNotifications}
                  onCheckUpdates={() => shield.checkForDatabaseUpdates(false)}
                  onUpdateSettings={shield.updateSettings}
                  onOpenScreener={() => setScreenerOpen(true)}
                />
              )}

              {activeTab === 'privasi' && (
                <PrivacyVaultView
                  user={shield.user}
                  isOnline={shield.isOnline}
                  pendingSyncCount={shield.pendingSyncCount}
                  settings={shield.settings}
                  blockedNumbers={shield.blockedNumbers}
                  callLogs={shield.callLogs}
                  directoryCount={shield.directory.length}
                  vaultUnlocked={shield.vaultUnlocked}
                  hasVaultConfigured={shield.hasVaultConfigured}
                  onUnlockOrSetupVault={shield.unlockOrSetupVault}
                  onLockVault={shield.lockVault}
                  onUpdateSettings={shield.updateSettings}
                  onSignIn={shield.signInWithGoogle}
                  onSignOut={shield.logout}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (Compact, <= 15% total sticky height) */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-sm md:hidden dark:border-slate-800 dark:bg-slate-900/95">
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-blue-700 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Action Feedback Toast */}
      {shield.statusNotice && (
        <div
          role="status"
          className="fixed bottom-16 right-4 z-40 max-w-sm rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg md:bottom-4 dark:border-slate-700 dark:bg-slate-800"
        >
          {shield.statusNotice}
        </div>
      )}

      <OfflineIndicator />

      <CallScreenerModal
        isOpen={screenerOpen}
        onClose={() => setScreenerOpen(false)}
        onScreenCall={shield.screenIncomingCall}
        onBlockNumber={shield.blockNumber}
        maskNumbers={shield.settings.privacyMaskLogs}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <JagaKontakWorkspace />
    </ErrorBoundary>
  );
}
