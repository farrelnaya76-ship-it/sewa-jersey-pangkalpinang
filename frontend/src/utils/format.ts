import type { PaymentStatus, Product, RentalStatus, ReturnStatus } from '../types';

export const HERO_IMAGE_URL = '/images/futsal-game.jpg';

export function getProductCartCapacity(product: Product): number {
  const outletCapacities =
    product.product_type === 'jersey'
      ? product.location_stocks?.map((stock) => stock.stock_available) || []
      : [];
  return outletCapacities.length > 0
    ? Math.max(...outletCapacities)
    : product.stock_available;
}

const PRODUCT_IMAGE_MAP: Record<number, string> = {
  5: '/images/bola_specs_futsal_1795587295490.jpg',
  6: '/images/bola_ortuseight_pro_1795587295019.jpg',
};

export function getProductImage(product: Pick<Product, 'product_id' | 'product_type' | 'color'>): string {
  if (product.product_type === 'ball') {
    return PRODUCT_IMAGE_MAP[product.product_id] || '/images/bola_specs_futsal_1795587295490.jpg';
  }

  const colorLower = (product.color || '').toLowerCase();
  if (colorLower.includes('hitam') || colorLower.includes('black')) {
    return '/images/jersey-black-pangkalpinang.png';
  }
  if (colorLower.includes('merah') || colorLower.includes('red') || colorLower.includes('crimson')) {
    return '/images/jersey-red-pangkalpinang.png';
  }
  if (colorLower.includes('biru') || colorLower.includes('blue') || colorLower.includes('navy')) {
    return '/images/jersey-blue-pangkalpinang.png';
  }
  if (colorLower.includes('hijau') || colorLower.includes('emerald')) {
    return '/images/jersey_babel_emerald_1795587294203.jpg';
  }
  return '/images/jersey_garuda_navy_1795587294551.jpg';
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatDateId(dateValue: string | null | undefined): string {
  if (!dateValue) return '-';
  const normalized = dateValue.includes('T')
    ? dateValue
    : dateValue.includes(' ')
    ? dateValue.replace(' ', 'T')
    : `${dateValue}T00:00:00`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return dateValue;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function calculateDaysInclusive(startDate: string, dueDate: string): number {
  const start = new Date(`${startDate}T00:00:00`);
  const due = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(due.getTime())) return 1;
  const diff = Math.ceil((due.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff);
}

export function getRentalStatusMeta(status: RentalStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case 'pending':
      return {
        label: 'Menunggu Konfirmasi',
        classes: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      };
    case 'confirmed':
      return {
        label: 'Dikonfirmasi',
        classes: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
      };
    case 'rented':
      return {
        label: 'Sedang Disewa',
        classes: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
      };
    case 'completed':
      return {
        label: 'Selesai',
        classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      };
    case 'cancelled':
      return {
        label: 'Dibatalkan',
        classes: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      };
  }
}

export function getPaymentStatusMeta(status: PaymentStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case 'paid':
      return {
        label: 'Lunas',
        classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      };
    case 'pending':
      return {
        label: 'Belum Dibayar',
        classes: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      };
    case 'failed':
      return {
        label: 'Gagal / Batal',
        classes: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      };
  }
}

export function getReturnStatusMeta(status: ReturnStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case 'good':
      return {
        label: 'Kondisi Baik',
        classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      };
    case 'damaged':
      return {
        label: 'Rusak Ringan/Berat',
        classes: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      };
    case 'lost':
      return {
        label: 'Hilang',
        classes: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      };
  }
}
