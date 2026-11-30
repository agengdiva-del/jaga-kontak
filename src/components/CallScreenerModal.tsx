import React, { useState } from 'react';
import { PhoneCall, PhoneOff, ShieldAlert, ShieldCheck, AlertTriangle, X } from 'lucide-react';
import { ScreeningResult } from '../hooks/useCallerShield';
import { CATEGORY_META, formatPhoneDisplay } from '../lib/phoneUtils';

interface CallScreenerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScreenCall: (phone: string, note?: string) => Promise<ScreeningResult | null>;
  onBlockNumber: (params: {
    phoneNumber: string;
    label: string;
    reason: string;
    note?: string;
    autoBlocked?: boolean;
  }) => Promise<void>;
  maskNumbers: boolean;
}

const PRESET_NUMBERS = [
  { label: 'Penipuan Resi APK', phone: '081199880011' },
  { label: 'Telemarketing Asuransi', phone: '02150889900' },
  { label: 'Kurir JNE Express', phone: '081399001122' },
  { label: 'Scam Internasional', phone: '+855964412088' },
];

export const CallScreenerModal: React.FC<CallScreenerModalProps> = ({
  isOpen,
  onClose,
  onScreenCall,
  onBlockNumber,
  maskNumbers,
}) => {
  const [phoneInput, setPhoneInput] = useState('081199880011');
  const [noteInput, setNoteInput] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ScreeningResult | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRunning(true);
    try {
      const res = await onScreenCall(phoneInput, noteInput);
      if (res) setResult(res);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="screener-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="screener-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-white"
            >
              Simulasi &amp; Uji Penyaringan Panggilan Masuk
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Uji identifikasi nomor real-time dan aturan pemblokiran otomatis, baik saat daring maupun offline.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela uji panggilan"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {PRESET_NUMBERS.map((preset) => (
            <button
              key={preset.phone}
              type="button"
              onClick={() => {
                setPhoneInput(preset.phone);
                setResult(null);
              }}
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="screen-phone-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Nomor Telepon Masuk
            </label>
            <input
              id="screen-phone-input"
              type="text"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="Contoh: 081199880011 atau +62812..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              required
            />
          </div>

          <div>
            <label
              htmlFor="screen-note-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Catatan Pribadi (Opsional, dienkripsi AES-256-GCM jika brankas terbuka)
            </label>
            <input
              id="screen-note-input"
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Misal: Mengaku dari bank meminta PIN"
              maxLength={240}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={running}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <PhoneCall className="h-4 w-4" />
              {running ? 'Menyaring...' : 'Saring Panggilan'}
            </button>
          </div>
        </form>

        {result && (
          <div
            className={`mt-5 rounded-xl border p-4 ${
              result.action === 'blocked'
                ? 'border-red-200 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/40'
                : result.action === 'warned'
                ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/40'
                : 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/40'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {result.action === 'blocked' ? (
                  <PhoneOff className="h-5 w-5 shrink-0 text-red-700 dark:text-red-400" />
                ) : result.action === 'warned' ? (
                  <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
                ) : (
                  <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                )}
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    {result.action === 'blocked'
                      ? 'Diblokir Otomatis'
                      : result.action === 'warned'
                      ? 'Peringatan Penelepon'
                      : 'Panggilan Diizinkan'}
                  </div>
                  <div className="mt-0.5 text-base font-semibold text-slate-900 dark:text-white">
                    {result.callerName}
                  </div>
                </div>
              </div>
              <div className="text-right font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                Skor Risiko: {result.spamScore}/100
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span className="font-mono tabular-nums">
                {formatPhoneDisplay(result.phoneNumber, maskNumbers)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{result.carrier}</span>
              <span aria-hidden="true">·</span>
              <span>{CATEGORY_META[result.category].label}</span>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              {result.reason}
            </p>

            {result.action !== 'blocked' && (
              <button
                type="button"
                onClick={() =>
                  onBlockNumber({
                    phoneNumber: result.phoneNumber,
                    label: result.callerName,
                    reason: result.category,
                    note: noteInput,
                    autoBlocked: false,
                  })
                }
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/60"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Blokir Nomor Ini Permanen
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
