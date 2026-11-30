import React, { useMemo, useState } from 'react';
import { Bell, BellRing, PhoneIncoming, RefreshCw } from 'lucide-react';
import { formatPhoneDisplay } from '../lib/phoneUtils';
import { PushPermissionState } from '../lib/pushNotifications';
import {
  CallAction,
  CallLogRecord,
  DatabaseUpdateMeta,
  UserSyncSettings,
} from '../types/caller';

interface HistoryUpdatesViewProps {
  callLogs: CallLogRecord[];
  dbUpdates: DatabaseUpdateMeta[];
  directoryCount: number;
  lastDbCheckAt: string | null;
  pushPermission: PushPermissionState;
  settings: UserSyncSettings;
  vaultUnlocked: boolean;
  unlockedNotesMap: Record<string, string>;
  onEnablePush: () => Promise<void>;
  onCheckUpdates: () => Promise<void>;
  onUpdateSettings: (patch: Partial<UserSyncSettings>) => Promise<void>;
  onOpenScreener: () => void;
}

export const HistoryUpdatesView: React.FC<HistoryUpdatesViewProps> = ({
  callLogs,
  dbUpdates,
  directoryCount,
  lastDbCheckAt,
  pushPermission,
  settings,
  vaultUnlocked,
  unlockedNotesMap,
  onEnablePush,
  onCheckUpdates,
  onUpdateSettings,
  onOpenScreener,
}) => {
  const [actionFilter, setActionFilter] = useState<'all' | CallAction>('all');
  const [checking, setChecking] = useState(false);

  const filteredLogs = useMemo(() => {
    if (actionFilter === 'all') return callLogs;
    return callLogs.filter((l) => l.action === actionFilter);
  }, [callLogs, actionFilter]);

  const handleManualUpdate = async () => {
    setChecking(true);
    try {
      await onCheckUpdates();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Database Updates & Push Notification Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Pembaruan Basis Data &amp; Notifikasi Push
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Terima pemberitahuan berkala ketika tanda tangan nomor spam baru ditambahkan ke cache offline Anda.
              </p>
            </div>
            <BellRing className="h-5 w-5 shrink-0 text-blue-700 dark:text-blue-400" />
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-4 border-y border-slate-100 py-4 text-sm dark:border-slate-800">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                Rekaman Cache Offline
              </dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {directoryCount.toLocaleString('id-ID')} nomor
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                Sinkronisasi Terakhir
              </dt>
              <dd className="mt-0.5 font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-white">
                {lastDbCheckAt
                  ? new Date(lastDbCheckAt).toLocaleString('id-ID')
                  : 'Baru saja dimuat'}
              </dd>
            </div>
          </dl>

          <div className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="push-interval-select"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Frekuensi Pembaruan Berkala
              </label>
              <select
                id="push-interval-select"
                value={settings.pushIntervalMinutes}
                onChange={(e) =>
                  onUpdateSettings({ pushIntervalMinutes: Number(e.target.value) })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value={15}>Setiap 15 Menit</option>
                <option value={60}>Setiap 1 Jam</option>
                <option value={360}>Setiap 6 Jam</option>
                <option value={1440}>Setiap 24 Jam</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-3">
              {pushPermission !== 'granted' && (
                <button
                  type="button"
                  onClick={onEnablePush}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                >
                  <Bell className="h-3.5 w-3.5" />
                  Aktifkan Notifikasi Push
                </button>
              )}
              <button
                type="button"
                onClick={handleManualUpdate}
                disabled={checking}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
                {checking ? 'Memeriksa...' : 'Periksa Pembaruan Sekarang'}
              </button>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400">
              Status izin browser:{' '}
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {pushPermission === 'granted'
                  ? 'Aktif (Notifikasi Diizinkan)'
                  : pushPermission === 'denied'
                  ? 'Diblokir oleh Pengaturan Browser'
                  : pushPermission === 'unsupported'
                  ? 'Tidak Didukung di Peramban Ini'
                  : 'Menunggu Aktivasi'}
              </span>
            </div>
          </div>
        </section>

        {/* Release Feed */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Rilis Pembaruan Basis Data Spam
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Catatan pembaruan tanda tangan spam yang telah diunduh ke penyimpanan lokal.
          </p>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {dbUpdates.map((rel) => (
              <div key={rel.id} className="py-3.5 first:pt-1 last:pb-0">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                    Versi {rel.version}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    +{rel.newSpamCount.toLocaleString('id-ID')} nomor ·{' '}
                    {new Date(rel.publishedAt).toLocaleDateString('id-ID')}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {rel.summary}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Call Screening History Table */}
      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Riwayat Penyaringan Panggilan ({filteredLogs.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Catatan panggilan yang diidentifikasi atau diblokir otomatis oleh JagaKontak.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'blocked', label: 'Diblokir' },
                { id: 'warned', label: 'Peringatan' },
                { id: 'allowed', label: 'Diizinkan' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActionFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  actionFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-10 text-center">
            <PhoneIncoming className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
              Belum ada riwayat panggilan tersaring
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Gunakan fitur Uji Panggilan Masuk untuk melihat cara penyaringan otomatis bekerja.
            </p>
            <button
              type="button"
              onClick={onOpenScreener}
              className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Uji Panggilan Masuk
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3">Waktu</th>
                  <th className="px-6 py-3">Nomor</th>
                  <th className="px-6 py-3">Identitas Terdeteksi</th>
                  <th className="px-6 py-3">Keputusan</th>
                  <th className="px-6 py-3 text-right">Skor Risiko</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLogs.map((log) => {
                  const note = unlockedNotesMap[`log:${log.id}`];
                  return (
                    <tr
                      key={log.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-6 py-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {new Date(log.createdAt).toLocaleString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-6 py-3 font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-white">
                        {formatPhoneDisplay(log.phoneNumber, settings.privacyMaskLogs)}
                      </td>
                      <td className="px-6 py-3">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {log.callerName}
                        </div>
                        {log.encryptedNote && (
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {log.encryptedNote.startsWith('v1:') && !vaultUnlocked
                              ? 'Catatan terenkripsi (brankas terkunci)'
                              : note || log.encryptedNote}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-3 text-xs font-medium">
                        <span
                          className={
                            log.action === 'blocked'
                              ? 'text-red-700 dark:text-red-400'
                              : log.action === 'warned'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }
                        >
                          {log.action === 'blocked'
                            ? 'Diblokir Otomatis'
                            : log.action === 'warned'
                            ? 'Peringatan'
                            : 'Diizinkan'}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                        {log.spamScore}/100
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
