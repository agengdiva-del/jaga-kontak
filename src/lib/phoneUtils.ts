import { CallerCategory } from '../types/caller';

export function normalizePhoneNumber(input: string): string {
  const digitsOnly = input.replace(/[^0-9]/g, '');
  if (!digitsOnly) return '';
  if (digitsOnly.startsWith('00')) {
    return digitsOnly.slice(2);
  }
  if (digitsOnly.startsWith('0')) {
    return `62${digitsOnly.slice(1)}`;
  }
  return digitsOnly;
}

export function formatPhoneDisplay(rawOrNormalized: string, mask = false): string {
  const digits = normalizePhoneNumber(rawOrNormalized);
  if (!digits) return rawOrNormalized;

  if (digits.startsWith('62')) {
    const rest = digits.slice(2);
    if (mask && rest.length >= 6) {
      const head = rest.slice(0, 3);
      const tail = rest.slice(-3);
      return `+62 ${head}-••••-${tail}`;
    }
    if (rest.length <= 4) return `+62 ${rest}`;
    if (rest.length <= 8) return `+62 ${rest.slice(0, 3)}-${rest.slice(3)}`;
    if (rest.length <= 12) {
      return `+62 ${rest.slice(0, 3)}-${rest.slice(3, 7)}-${rest.slice(7)}`;
    }
    return `+62 ${rest.slice(0, 3)}-${rest.slice(3, 7)}-${rest.slice(7, 11)}-${rest.slice(11)}`;
  }

  if (mask && digits.length >= 6) {
    return `+${digits.slice(0, 2)} ••••-${digits.slice(-4)}`;
  }

  return `+${digits}`;
}

export function detectCarrierAndRegion(normalized: string): { carrier: string; region: string } {
  if (!normalized) {
    return { carrier: 'Tidak Diketahui', region: 'Tidak Diketahui' };
  }

  if (normalized.startsWith('62')) {
    const local = `0${normalized.slice(2)}`;
    if (/^08(11|12|13|21|22|23|51|52|53)/.test(local)) {
      return { carrier: 'Telkomsel', region: 'Indonesia · Seluler Nasional' };
    }
    if (/^08(14|15|16|55|56|57|58)/.test(local)) {
      return { carrier: 'Indosat Ooredoo Hutchison', region: 'Indonesia · Seluler Nasional' };
    }
    if (/^08(17|18|19|59|77|78)/.test(local)) {
      return { carrier: 'XL Axiata', region: 'Indonesia · Seluler Nasional' };
    }
    if (/^08(95|96|97|98|99)/.test(local)) {
      return { carrier: 'Tri (3 Indonesia)', region: 'Indonesia · Seluler Nasional' };
    }
    if (/^08(81|82|83|84|85|86|87|88|89)/.test(local)) {
      return { carrier: 'Smartfren', region: 'Indonesia · Seluler Nasional' };
    }
    if (local.startsWith('021')) {
      return { carrier: 'Telkom PSTN / VoIP', region: 'Jabodetabek, DKI Jakarta' };
    }
    if (local.startsWith('022')) {
      return { carrier: 'Telkom PSTN', region: 'Bandung, Jawa Barat' };
    }
    if (local.startsWith('024')) {
      return { carrier: 'Telkom PSTN', region: 'Semarang, Jawa Tengah' };
    }
    if (local.startsWith('031')) {
      return { carrier: 'Telkom PSTN', region: 'Surabaya, Jawa Timur' };
    }
    if (local.startsWith('061')) {
      return { carrier: 'Telkom PSTN', region: 'Medan, Sumatera Utara' };
    }
    if (local.startsWith('01500') || local.startsWith('0140')) {
      return { carrier: 'Layanan Call Center', region: 'Indonesia · Nasional' };
    }
    return { carrier: 'Operator Indonesia', region: 'Indonesia' };
  }

  if (normalized.startsWith('65')) return { carrier: 'Singtel / StarHub', region: 'Singapura (+65)' };
  if (normalized.startsWith('60')) return { carrier: 'Maxis / Celcom', region: 'Malaysia (+60)' };
  if (normalized.startsWith('855')) return { carrier: 'VoIP Internasional', region: 'Kamboja (+855)' };
  if (normalized.startsWith('1')) return { carrier: 'AT&T / T-Mobile / VoIP', region: 'Amerika Utara (+1)' };
  if (normalized.startsWith('44')) return { carrier: 'BT / Vodafone', region: 'Inggris (+44)' };

  return { carrier: 'Jaringan Internasional', region: 'Luar Negeri' };
}

export const CATEGORY_META: Record<
  CallerCategory,
  {
    label: string;
    shortDesc: string;
    textColor: string;
    surfaceClass: string;
    riskLevel: 'safe' | 'caution' | 'danger';
  }
> = {
  aman: {
    label: 'Aman & Dikenal',
    shortDesc: 'Nomor kontak tepercaya tanpa indikasi spam',
    textColor: 'text-emerald-700 dark:text-emerald-400',
    surfaceClass: 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/40',
    riskLevel: 'safe',
  },
  bisnis: {
    label: 'Bisnis Terverifikasi',
    shortDesc: 'Layanan pelanggan atau instansi resmi',
    textColor: 'text-blue-700 dark:text-blue-400',
    surfaceClass: 'border-blue-200 bg-blue-50/70 dark:border-blue-900/60 dark:bg-blue-950/40',
    riskLevel: 'safe',
  },
  kurir: {
    label: 'Kurir & Pengantaran',
    shortDesc: 'Driver ojek daring atau kurir logistik paket',
    textColor: 'text-emerald-700 dark:text-emerald-400',
    surfaceClass: 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/40',
    riskLevel: 'safe',
  },
  telemarketing: {
    label: 'Telemarketing',
    shortDesc: 'Penawaran kartu kredit, asuransi, atau promosi',
    textColor: 'text-amber-700 dark:text-amber-400',
    surfaceClass: 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/40',
    riskLevel: 'caution',
  },
  spam: {
    label: 'Spam Mengganggu',
    shortDesc: 'Panggilan massal otomatis atau robocall berulang',
    textColor: 'text-red-700 dark:text-red-400',
    surfaceClass: 'border-red-200 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/40',
    riskLevel: 'danger',
  },
  penipuan: {
    label: 'Indikasi Penipuan',
    shortDesc: 'Modus phishing OTP, APK resi palsu, atau pinjol ilegal',
    textColor: 'text-red-700 dark:text-red-400',
    surfaceClass: 'border-red-200 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/40',
    riskLevel: 'danger',
  },
};
