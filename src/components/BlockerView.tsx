import React, { useState } from 'react';
import { Lock, Plus, ShieldBan, Trash2, Unlock } from 'lucide-react';
import { formatPhoneDisplay } from '../lib/phoneUtils';
import {
  BlockedNumberRecord,
  CallerCategory,
  UserSyncSettings,
} from '../types/caller';

interface BlockerViewProps {
  blockedNumbers: BlockedNumberRecord[];
  settings: UserSyncSettings;
  vaultUnlocked: boolean;
  unlockedNotesMap: Record<string, string>;
  onUpdateSettings: (patch: Partial<UserSyncSettings>) => Promise<void>;
  onBlockNumber: (params: {
    phoneNumber: string;
    label: string;
    reason: string;
    note?: string;
    autoBlocked?: boolean;
  }) => Promise<void>;
  onUnblockNumber: (blockId: string) => Promise<void>;
  onNavigatePrivacy: () => void;
}

const AUTO_BLOCK_CATEGORY_OPTIONS: { id: CallerCategory; label: string; desc: string }[] = [
  { id: 'penipuan', label: 'Penipuan & Phishing', desc: 'Modus OTP, APK resi palsu, pinjol ilegal' },
  { id: 'spam', label: 'Spam & Robocall', desc: 'Panggilan massal berulang dan bot rekaman' },
  { id: 'telemarketing', label: 'Telemarketing', desc: 'Penawaran kartu kredit, asuransi, dan iklan' },
];

export const BlockerView: React.FC<BlockerViewProps> = ({
  blockedNumbers,
  settings,
  vaultUnlocked,
  unlockedNotesMap,
  onUpdateSettings,
  onBlockNumber,
  onUnblockNumber,
  onNavigatePrivacy,
}) => {
  const [phoneInput, setPhoneInput] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [reasonInput, setReasonInput] = useState('penipuan');
  const [noteInput, setNoteInput] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleCategory = (cat: CallerCategory) => {
    const exists = settings.autoBlockCategories.includes(cat);
    const next = exists
      ? settings.autoBlockCategories.filter((c) => c !== cat)
      : [...settings.autoBlockCategories, cat];
    onUpdateSettings({ autoBlockCategories: next });
  };

  const handleManualBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneInput.trim()) return;
    setSaving(true);
    try {
      await onBlockNumber({
        phoneNumber: phoneInput.trim(),
        label: labelInput.trim() || 'Nomor Diblokir Manual',
        reason: reasonInput,
        note: noteInput.trim(),
        autoBlocked: false,
      });
      setPhoneInput('');
      setLabelInput('');
      setNoteInput('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Auto-block rules + Manual block form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Auto-block Rules */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Aturan Pemblokiran Spam Otomatis
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Aturan ini tersinkronisasi ke seluruh perangkat Anda dan berjalan otomatis bahkan tanpa koneksi internet.
          </p>

          <div className="mt-5">
            <div className="flex items-center justify-between text-sm">
              <label
                htmlFor="threshold-slider"
                className="font-medium text-slate-800 dark:text-slate-200"
              >
                Ambang Batas Skor Spam Otomatis
              </label>
              <span className="font-mono font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                Skor ≥ {settings.autoBlockThreshold}/100
              </span>
            </div>
            <input
              id="threshold-slider"
              type="range"
              min={30}
              max={95}
              step={5}
              value={settings.autoBlockThreshold}
              onChange={(e) =>
                onUpdateSettings({ autoBlockThreshold: Number(e.target.value) })
              }
              className="mt-2.5 w-full accent-blue-700"
            />
            <div className="mt-1 flex justify-between text-xs text-slate-400">
              <span>Ketat (30)</span>
              <span>Seimbang (70)</span>
              <span>Hanya Risiko Kritis (95)</span>
            </div>
          </div>

          <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Blokir Otomatis Berdasarkan Kategori
            </div>
            {AUTO_BLOCK_CATEGORY_OPTIONS.map((opt) => {
              const checked = settings.autoBlockCategories.includes(opt.id);
              return (
                <label
                  key={opt.id}
                  className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-white">
                      {opt.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {opt.desc}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCategory(opt.id)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                </label>
              );
            })}
          </div>
        </section>

        {/* Manual Block Form */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Tambahkan ke Daftar Blokir
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Catatan pribadi Anda diamankan dengan enkripsi AES-256-GCM sebelum disimpan ke cloud.
          </p>

          <form onSubmit={handleManualBlock} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="manual-block-phone"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Nomor Telepon
              </label>
              <input
                id="manual-block-phone"
                type="text"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Contoh: 081234567890"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="manual-block-label"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Label / Nama Penelepon
              </label>
              <input
                id="manual-block-label"
                type="text"
                value={labelInput}
                onChange={(e) => setLabelInput(e.target.value)}
                placeholder="Misal: Sales Kartu Kredit Mengganggu"
                maxLength={120}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="manual-block-reason"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Kategori Alasan
              </label>
              <select
                id="manual-block-reason"
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="penipuan">Penipuan / Phishing</option>
                <option value="spam">Spam Berulang</option>
                <option value="telemarketing">Telemarketing</option>
                <option value="pribadi">Alasan Pribadi</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="manual-block-note"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Catatan Pribadi {vaultUnlocked ? '(Terenkripsi AES-256-GCM)' : '(Opsional)'}
              </label>
              <input
                id="manual-block-note"
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Hanya dapat dibaca oleh Anda"
                maxLength={300}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {saving ? 'Menyimpan...' : 'Blokir Nomor'}
            </button>
          </form>
        </section>
      </div>

      {/* Blocked Numbers Table */}
      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Daftar Nomor Diblokir ({blockedNumbers.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Nomor pada daftar ini langsung ditolak sebelum perangkat berdering.
            </p>
          </div>
          {!vaultUnlocked && blockedNumbers.some((b) => b.encryptedNote.startsWith('v1:')) && (
            <button
              type="button"
              onClick={onNavigatePrivacy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Unlock className="h-3.5 w-3.5" />
              Buka Brankas untuk Baca Catatan
            </button>
          )}
        </div>

        {blockedNumbers.length === 0 ? (
          <div className="p-10 text-center">
            <ShieldBan className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
              Belum ada nomor dalam daftar blokir pribadi Anda
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Tambahkan nomor secara manual di atas atau blokir langsung dari tab Pencarian.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3">Nomor Telepon</th>
                  <th className="px-6 py-3">Label &amp; Alasan</th>
                  <th className="px-6 py-3">Catatan Terenkripsi</th>
                  <th className="px-6 py-3">Status Sinkron</th>
                  <th className="px-6 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {blockedNumbers.map((item) => {
                  const isEncrypted = item.encryptedNote.startsWith('v1:');
                  const decrypted = unlockedNotesMap[`block:${item.id}`];

                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-6 py-3 font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-white">
                        {formatPhoneDisplay(item.phoneNumber, settings.privacyMaskLogs)}
                      </td>
                      <td className="px-6 py-3">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {item.label}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {item.reason} · {item.autoBlocked ? 'Otomatis' : 'Manual'}
                        </div>
                      </td>
                      <td className="px-6 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {!item.encryptedNote ? (
                          <span className="text-slate-400">—</span>
                        ) : isEncrypted && !vaultUnlocked ? (
                          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                            <Lock className="h-3 w-3" />
                            Terkunci (AES-256-GCM)
                          </span>
                        ) : (
                          <span>{decrypted ?? item.encryptedNote}</span>
                        )}
                      </td>
                      <td className="px-6 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {item.pendingSync ? 'Antrean Offline' : 'Tersinkron Cloud'}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onUnblockNumber(item.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="h-3 w-3" />
                          Hapus
                        </button>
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
