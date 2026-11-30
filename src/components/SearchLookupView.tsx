import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Hash,
  PhoneCall,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { sha256Fingerprint } from '../lib/cryptoVault';
import {
  CATEGORY_META,
  detectCarrierAndRegion,
  formatPhoneDisplay,
  normalizePhoneNumber,
} from '../lib/phoneUtils';
import { BlockedNumberRecord, CallerCategory, CallerEntry } from '../types/caller';

interface SearchLookupViewProps {
  directory: CallerEntry[];
  blockedNumbers: BlockedNumberRecord[];
  maskNumbers: boolean;
  onSearch: (query: string) => CallerEntry[];
  onBlockNumber: (params: {
    phoneNumber: string;
    label: string;
    reason: string;
    note?: string;
    autoBlocked?: boolean;
  }) => Promise<void>;
  onUnblockNumber: (blockId: string) => Promise<void>;
  onSubmitTag: (params: {
    phoneNumber: string;
    tag: string;
    category: CallerCategory;
  }) => Promise<void>;
  onOpenScreener: () => void;
}

const FILTER_OPTIONS: { id: 'all' | 'risk' | 'safe'; label: string }[] = [
  { id: 'all', label: 'Semua Nomor' },
  { id: 'risk', label: 'Spam & Penipuan' },
  { id: 'safe', label: 'Aman & Kurir' },
];

export const SearchLookupView: React.FC<SearchLookupViewProps> = ({
  directory,
  blockedNumbers,
  maskNumbers,
  onSearch,
  onBlockNumber,
  onUnblockNumber,
  onSubmitTag,
  onOpenScreener,
}) => {
  const [queryText, setQueryText] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'risk' | 'safe'>('all');
  const [selectedId, setSelectedId] = useState<string>(directory[0]?.id || '');
  const [queryHash, setQueryHash] = useState<string>('');

  const [showTagForm, setShowTagForm] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [tagCategory, setTagCategory] = useState<CallerCategory>('spam');
  const [submittingTag, setSubmittingTag] = useState(false);

  const normalizedQuery = normalizePhoneNumber(queryText);

  useEffect(() => {
    let active = true;
    const target = normalizedQuery || queryText.trim();
    if (!target) {
      setQueryHash('');
      return;
    }
    sha256Fingerprint(target).then((hash) => {
      if (active) setQueryHash(hash.slice(0, 16));
    });
    return () => {
      active = false;
    };
  }, [normalizedQuery, queryText]);

  const filteredResults = useMemo(() => {
    const base = onSearch(queryText);
    return base.filter((entry) => {
      if (filterMode === 'risk') {
        return entry.category === 'penipuan' || entry.category === 'spam' || entry.category === 'telemarketing';
      }
      if (filterMode === 'safe') {
        return entry.category === 'aman' || entry.category === 'bisnis' || entry.category === 'kurir';
      }
      return true;
    });
  }, [onSearch, queryText, filterMode]);

  const selectedEntry = useMemo(() => {
    return (
      directory.find((item) => item.id === selectedId) ||
      filteredResults[0] ||
      null
    );
  }, [directory, selectedId, filteredResults]);

  const adHocInfo = useMemo(() => {
    if (!normalizedQuery || normalizedQuery.length < 6) return null;
    const exactMatch = directory.find((d) => d.id === normalizedQuery);
    if (exactMatch) return null;
    const { carrier, region } = detectCarrierAndRegion(normalizedQuery);
    return {
      id: normalizedQuery,
      phoneNumber: `+${normalizedQuery}`,
      carrier,
      region,
    };
  }, [normalizedQuery, directory]);

  const activeTargetPhone = adHocInfo ? adHocInfo.phoneNumber : selectedEntry?.phoneNumber || '';
  const activeTargetId = adHocInfo ? adHocInfo.id : selectedEntry?.id || '';
  const isBlocked = blockedNumbers.some((b) => b.id === activeTargetId);

  const handleTagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTargetPhone || !tagInput.trim()) return;
    setSubmittingTag(true);
    try {
      await onSubmitTag({
        phoneNumber: activeTargetPhone,
        tag: tagInput.trim(),
        category: tagCategory,
      });
      setTagInput('');
      setShowTagForm(false);
    } finally {
      setSubmittingTag(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Hero / Focal Anchor */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white" style={{ textWrap: 'balance' }}>
              Cari Nomor Telepon &amp; Identifikasi Nama Real-Time
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Ketik nomor telepon tidak dikenal atau nama tag komunitas. Kueri dilindungi sidik jari SHA-256 dan tetap berfungsi penuh dalam mode offline.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenScreener}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <PhoneCall className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            Uji Panggilan Masuk
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Cari nomor (+62811..., 021...) atau nama/tag (Kurir JNE, Pinjol, BCA)..."
              aria-label="Cari nomor telepon atau nama"
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterMode(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filterMode === opt.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {queryHash && (
          <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>Sidik jari pencarian SHA-256:</span>
            <code className="font-mono text-slate-700 dark:text-slate-300">{queryHash}…</code>
          </div>
        )}
      </section>

      {/* Main Split Grid: Directory Results + Detailed Caller Identity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left List */}
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Basis Data Penelepon ({filteredResults.length})
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Ketuk baris untuk detail tag
            </span>
          </div>

          {filteredResults.length === 0 && !adHocInfo ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Tidak ada kecocokan untuk &ldquo;{queryText}&rdquo;
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Masukkan minimal 6 digit nomor telepon untuk mendeteksi operator, wilayah, dan menambahkan tag baru.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {adHocInfo && (
                <button
                  type="button"
                  onClick={() => setSelectedId(adHocInfo.id)}
                  className="flex w-full items-center justify-between gap-4 bg-blue-50/50 px-5 py-3.5 text-left transition-colors hover:bg-blue-50 dark:bg-blue-950/30 dark:hover:bg-blue-950/50"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-blue-800 dark:text-blue-300">
                      Nomor Baru Terdeteksi: {formatPhoneDisplay(adHocInfo.phoneNumber, maskNumbers)}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <span>{adHocInfo.carrier}</span>
                      <span aria-hidden="true">·</span>
                      <span>{adHocInfo.region}</span>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-blue-700 whitespace-nowrap shrink-0 dark:text-blue-400">
                    Beri Tag
                  </span>
                </button>
              )}

              {filteredResults.map((entry) => {
                const meta = CATEGORY_META[entry.category];
                const isSelected = !adHocInfo && selectedEntry?.id === entry.id;
                const entryBlocked = blockedNumbers.some((b) => b.id === entry.id);

                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedId(entry.id)}
                    className={`flex w-full items-center justify-between gap-4 px-5 py-3 text-left transition-colors ${
                      isSelected
                        ? 'bg-slate-100/90 dark:bg-slate-800/80'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {entry.primaryName}
                        </span>
                        {entry.isVerified && (
                          <CheckCircle2
                            className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400"
                            aria-label="Terverifikasi"
                          />
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatPhoneDisplay(entry.phoneNumber, maskNumbers)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{meta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {entry.reportCount.toLocaleString('id-ID')} laporan
                        </span>
                        {entryBlocked && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-red-700 dark:text-red-400">
                              Diblokir
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`font-mono text-xs font-semibold tabular-nums ${meta.textColor}`}
                      >
                        {entry.spamScore}/100
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500">
                        Risiko
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          {adHocInfo ? (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                Hasil Deteksi Prefix Otomatis
              </div>
              <h3 className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatPhoneDisplay(adHocInfo.phoneNumber, maskNumbers)}
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Nomor ini belum memiliki catatan laporan di basis data komunitas.
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-4 border-y border-slate-100 py-4 text-sm dark:border-slate-800">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Operator</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">
                    {adHocInfo.carrier}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Wilayah</dt>
                  <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">
                    {adHocInfo.region}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setShowTagForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Beri Tag &amp; Simpan ke Basis Data
                </button>
                <button
                  type="button"
                  onClick={() =>
                    isBlocked
                      ? onUnblockNumber(adHocInfo.id)
                      : onBlockNumber({
                          phoneNumber: adHocInfo.phoneNumber,
                          label: 'Nomor Tidak Dikenal',
                          reason: 'spam',
                          autoBlocked: false,
                        })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {isBlocked ? 'Buka Blokir' : 'Blokir Nomor'}
                </button>
              </div>
            </div>
          ) : selectedEntry ? (
            <div>
              {(() => {
                const meta = CATEGORY_META[selectedEntry.category];
                return (
                  <>
                    <div className={`rounded-lg border p-4 ${meta.surfaceClass}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          {meta.riskLevel === 'danger' ? (
                            <ShieldAlert className={`h-5 w-5 shrink-0 ${meta.textColor}`} />
                          ) : meta.riskLevel === 'caution' ? (
                            <AlertTriangle className={`h-5 w-5 shrink-0 ${meta.textColor}`} />
                          ) : (
                            <ShieldCheck className={`h-5 w-5 shrink-0 ${meta.textColor}`} />
                          )}
                          <span className={`text-xs font-semibold ${meta.textColor}`}>
                            {meta.label}
                          </span>
                        </div>
                        <span className={`font-mono text-xs font-bold tabular-nums ${meta.textColor}`}>
                          Skor Spam: {selectedEntry.spamScore}/100
                        </span>
                      </div>
                      <h3 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                        {selectedEntry.primaryName}
                      </h3>
                      <div className="mt-1 font-mono text-sm tabular-nums text-slate-700 dark:text-slate-300">
                        {formatPhoneDisplay(selectedEntry.phoneNumber, maskNumbers)}
                      </div>
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                        {meta.shortDesc}
                      </p>
                    </div>

                    <dl className="mt-5 grid grid-cols-2 gap-4 border-b border-slate-100 pb-4 text-sm dark:border-slate-800">
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Operator</dt>
                        <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">
                          {selectedEntry.carrier}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Wilayah</dt>
                        <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">
                          {selectedEntry.region}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Laporan Komunitas</dt>
                        <dd className="mt-0.5 font-mono font-medium tabular-nums text-slate-900 dark:text-white">
                          {selectedEntry.reportCount.toLocaleString('id-ID')} laporan
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">Status Verifikasi</dt>
                        <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">
                          {selectedEntry.isVerified ? 'Terverifikasi Sistem' : 'Kontribusi Komunitas'}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          Tag Nama di Kontak Pengguna Lain ({selectedEntry.tags.length})
                        </h4>
                        <button
                          type="button"
                          onClick={() => setShowTagForm((v) => !v)}
                          className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                        >
                          + Tambah Tag
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {selectedEntry.tags.map((tag) => (
                          <div
                            key={tag}
                            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200"
                          >
                            <Hash className="h-3 w-3 text-slate-400" />
                            <span>{tag}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          isBlocked
                            ? onUnblockNumber(selectedEntry.id)
                            : onBlockNumber({
                                phoneNumber: selectedEntry.phoneNumber,
                                label: selectedEntry.primaryName,
                                reason: selectedEntry.category,
                                autoBlocked: false,
                              })
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          isBlocked
                            ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            : 'bg-red-600 text-white hover:bg-red-700'
                        }`}
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {isBlocked ? 'Hapus dari Daftar Blokir' : 'Blokir Nomor Ini'}
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          ) : null}

          {showTagForm && activeTargetPhone && (
            <form
              onSubmit={handleTagSubmit}
              className="mt-5 space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800"
            >
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                Tambahkan Tag Identitas untuk {formatPhoneDisplay(activeTargetPhone, maskNumbers)}
              </h4>
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="Misal: Kurir SiCepat atau Penipu OTP"
                maxLength={60}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <select
                value={tagCategory}
                onChange={(e) => setTagCategory(e.target.value as CallerCategory)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="penipuan">Indikasi Penipuan</option>
                <option value="spam">Spam Mengganggu</option>
                <option value="telemarketing">Telemarketing</option>
                <option value="kurir">Kurir &amp; Pengantaran</option>
                <option value="bisnis">Bisnis / Layanan Resmi</option>
                <option value="aman">Aman &amp; Dikenal</option>
              </select>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTagForm(false)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingTag}
                  className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {submittingTag ? 'Menyimpan...' : 'Simpan Tag'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
