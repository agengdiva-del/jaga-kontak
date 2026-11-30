import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Cloud,
  Download,
  EyeOff,
  KeyRound,
  Lock,
  Shield,
  Unlock,
} from 'lucide-react';
import { BlockedNumberRecord, CallLogRecord, UserSyncSettings } from '../types/caller';

interface PrivacyVaultViewProps {
  user: User | null;
  isOnline: boolean;
  pendingSyncCount: number;
  settings: UserSyncSettings;
  blockedNumbers: BlockedNumberRecord[];
  callLogs: CallLogRecord[];
  directoryCount: number;
  vaultUnlocked: boolean;
  hasVaultConfigured: boolean;
  onUnlockOrSetupVault: (passphrase: string) => Promise<{ ok: boolean; error?: string }>;
  onLockVault: () => void;
  onUpdateSettings: (patch: Partial<UserSyncSettings>) => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const PrivacyVaultView: React.FC<PrivacyVaultViewProps> = ({
  user,
  isOnline,
  pendingSyncCount,
  settings,
  blockedNumbers,
  callLogs,
  directoryCount,
  vaultUnlocked,
  hasVaultConfigured,
  onUnlockOrSetupVault,
  onLockVault,
  onUpdateSettings,
  onSignIn,
  onSignOut,
}) => {
  const [passphrase, setPassphrase] = useState('');
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const sampleEncryptedBlock = blockedNumbers.find((b) => b.encryptedNote.startsWith('v1:'));

  const handleVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVaultError(null);
    setBusy(true);
    try {
      const res = await onUnlockOrSetupVault(passphrase);
      if (!res.ok) {
        setVaultError(res.error || 'Gagal membuka brankas.');
      } else {
        setPassphrase('');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleExportEncryptedBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      encryption: 'AES-256-GCM + PBKDF2-SHA256',
      vaultSalt: settings.vaultSalt,
      settings: {
        autoBlockThreshold: settings.autoBlockThreshold,
        autoBlockCategories: settings.autoBlockCategories,
        privacyHideMyNumber: settings.privacyHideMyNumber,
        privacyMaskLogs: settings.privacyMaskLogs,
      },
      blockedNumbers,
      callLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jagakontak-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* AES-256-GCM Zero-Knowledge Vault */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Brankas Enkripsi Data (AES-256-GCM)
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Catatan pribadi pada daftar blokir dan riwayat panggilan dienkripsi di perangkat Anda menggunakan kunci turunan PBKDF2 sebelum disinkronkan ke cloud. Kata sandi tidak pernah dikirim ke server.
              </p>
            </div>
            {vaultUnlocked ? (
              <Unlock className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            ) : (
              <Lock className="h-5 w-5 shrink-0 text-slate-500 dark:text-slate-400" />
            )}
          </div>

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Status Brankas:
              </span>
              <span
                className={`font-semibold ${
                  vaultUnlocked
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {vaultUnlocked
                  ? 'Terbuka — Enkripsi & Dekripsi Aktif di Memori'
                  : hasVaultConfigured
                  ? 'Terkunci — Masukkan Kata Sandi Brankas'
                  : 'Belum Diatur — Buat Kata Sandi Brankas Anda'}
              </span>
            </div>

            {sampleEncryptedBlock && (
              <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Contoh Ciphertext Tersimpan di Firestore:
                </div>
                <code className="mt-1 block break-all font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  {sampleEncryptedBlock.encryptedNote}
                </code>
              </div>
            )}
          </div>

          {vaultUnlocked ? (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onLockVault}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Lock className="h-3.5 w-3.5" />
                Kunci Brankas Sekarang
              </button>
            </div>
          ) : (
            <form onSubmit={handleVaultSubmit} className="mt-5 space-y-3">
              <div>
                <label
                  htmlFor="vault-passphrase"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {hasVaultConfigured
                    ? 'Masukkan Kata Sandi Brankas untuk Dekripsi'
                    : 'Buat Kata Sandi Brankas Baru (Minimal 6 karakter)'}
                </label>
                <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="vault-passphrase"
                    type="password"
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    placeholder="Kata sandi enkripsi pribadi..."
                    minLength={6}
                    required
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    {busy
                      ? 'Memproses...'
                      : hasVaultConfigured
                      ? 'Buka Brankas'
                      : 'Aktifkan Enkripsi'}
                  </button>
                </div>
                {vaultError && (
                  <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                    {vaultError}
                  </p>
                )}
              </div>
            </form>
          )}
        </section>

        {/* Cloud Sync & Offline Cache */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Sinkronisasi Cloud &amp; Mode Offline
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Akses daftar blokir dan preferensi keamanan Anda secara mulus di berbagai perangkat.
              </p>
            </div>
            <Cloud className="h-5 w-5 shrink-0 text-blue-700 dark:text-blue-400" />
          </div>

          <dl className="mt-5 space-y-3 border-y border-slate-100 py-4 text-xs dark:border-slate-800">
            <div className="flex items-center justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Akun Sinkronisasi</dt>
              <dd className="font-medium text-slate-900 dark:text-white">
                {user ? user.email : 'Belum Masuk (Lokal Perangkat)'}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Koneksi Jaringan</dt>
              <dd className="font-medium text-slate-900 dark:text-white">
                {isOnline ? 'Daring (Cloud Firestore Aktif)' : 'Offline (Cache IndexedDB)'}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Antrean Sinkronisasi</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {pendingSyncCount} tertunda
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Basis Data Offline Tersedia</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {directoryCount} entri
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-col gap-2.5">
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="w-full rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Keluar dari Akun Cloud
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="w-full rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Masuk dengan Google untuk Sinkronisasi Cloud
              </button>
            )}

            <button
              type="button"
              onClick={handleExportEncryptedBackup}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              Ekspor Cadangan Terenkripsi (JSON)
            </button>
          </div>
        </section>
      </div>

      {/* Privacy Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <Shield className="h-5 w-5 text-blue-700 dark:text-blue-400" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Kontrol Privasi Pengguna
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-slate-200 p-4 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                Sembunyikan Visibilitas Tag Nomor Saya
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Mencegah nomor pribadi Anda muncul pada pencarian tag publik.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.privacyHideMyNumber}
              onChange={(e) =>
                onUpdateSettings({ privacyHideMyNumber: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-slate-200 p-4 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-white">
                <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                Samarkan Digit Tengah Nomor
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Menampilkan nomor dalam format tersamar (+62 812-••••-789) di layar.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.privacyMaskLogs}
              onChange={(e) =>
                onUpdateSettings({ privacyMaskLogs: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
          </label>
        </div>
      </section>
    </div>
  );
};
