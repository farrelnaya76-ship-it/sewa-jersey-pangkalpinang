import { useMemo, useState } from 'react';
import { Calendar, FileText, MapPin, Receipt } from 'lucide-react';
import { api } from '../services/api';
import type { Rental, RentalStatus } from '../types';
import {
  formatDateId,
  formatRupiah,
  getPaymentStatusMeta,
  getRentalStatusMeta,
} from '../utils/format';
import { RentalDetailModal } from './RentalDetailModal';

interface HistoryViewProps {
  rentals: Rental[];
  loading: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
  onGoToCatalog: () => void;
}

type StatusFilter = 'all' | RentalStatus;

const FILTER_TABS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'pending', label: 'pending' },
  { id: 'confirmed', label: 'confirmed' },
  { id: 'rented', label: 'rented' },
  { id: 'completed', label: 'completed' },
  { id: 'cancelled', label: 'cancelled' },
];

export function HistoryView({
  rentals,
  loading,
  error,
  onRefresh,
  onGoToCatalog,
}: HistoryViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedRentalId, setSelectedRentalId] = useState<number | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredRentals = useMemo(() => {
    if (statusFilter === 'all') return rentals;
    return rentals.filter((r) => r.rental_status === statusFilter);
  }, [rentals, statusFilter]);

  const selectedRental = useMemo(
    () => rentals.find((r) => r.rental_id === selectedRentalId) || null,
    [rentals, selectedRentalId]
  );

  async function handlePayNow(rentalId: number) {
    setActionLoading(true);
    setFeedback(null);
    try {
      const res = await api.payRental(rentalId);
      setFeedback(res.message);
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memperbarui pembayaran.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCancelRental(rentalId: number) {
    setActionLoading(true);
    setFeedback(null);
    try {
      const res = await api.cancelRental(rentalId);
      setFeedback(res.message);
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal membatalkan penyewaan.');
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Riwayat Penyewaan & Pembayaran
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Pantau status pesanan, konfirmasi pembayaran, dan periksa bukti pengembalian Anda.
          </p>
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0f172a] border border-slate-800 rounded-xl">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-200">
          {feedback}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-40 rounded-2xl border border-slate-800 bg-[#0f172a]/70 animate-pulse"
            />
          ))}
        </div>
      ) : filteredRentals.length === 0 ? (
        <div className="py-16 text-center rounded-2xl border border-slate-800 bg-[#0f172a]/60 space-y-3">
          <Receipt className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="text-base font-semibold text-slate-300">
            Belum ada riwayat penyewaan untuk filter ini
          </p>
          <p className="text-sm text-slate-500">
            Mulai sewa jersey tim atau bola futsal dari katalog Pangkalpinang kami.
          </p>
          <button
            type="button"
            onClick={onGoToCatalog}
            className="mt-2 px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors cursor-pointer"
          >
            Buka Katalog
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRentals.map((rental) => {
            const rMeta = getRentalStatusMeta(rental.rental_status);
            const pMeta = getPaymentStatusMeta(rental.payment?.payment_status || 'pending');

            return (
              <article
                key={rental.rental_id}
                className="p-5 sm:p-6 rounded-2xl border border-slate-800 bg-[#0f172a]/90 space-y-4 hover:border-slate-700 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono text-sm font-bold text-amber-400">
                      #RNT-{rental.rental_id}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-slate-400">
                      Dipesan {formatDateId(rental.rental_date)}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-300">
                      <MapPin className="w-3.5 h-3.5 text-amber-400" />
                      {rental.fulfillment_method === 'delivery'
                        ? `Antar: ${rental.delivery_address}`
                        : `Ambil: ${rental.location_name}`}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold ${rMeta.classes}`}
                    >
                      {rMeta.label}
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold ${pMeta.classes}`}
                    >
                      {pMeta.label}
                    </span>
                  </div>
                </div>

                {/* Items Preview */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-7 space-y-1.5">
                    {rental.items.map((item) => (
                      <div
                        key={item.rental_item_id}
                        className="flex items-center justify-between text-sm"
                      >
                        <span className="text-slate-200 truncate pr-3">
                          {item.product_name}{' '}
                          <span className="text-xs text-slate-400">
                            ({item.product_type === 'jersey' ? item.size : item.brand})
                          </span>
                        </span>
                        <span className="font-mono text-xs text-slate-400 shrink-0 tabular-nums">
                          {item.quantity}×
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="md:col-span-5 flex flex-col sm:flex-row md:flex-col lg:flex-row items-start sm:items-center md:items-end lg:items-center justify-between gap-3 md:border-l md:border-slate-800/80 md:pl-5">
                    <div>
                      <p className="text-xs text-slate-400 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-500" />
                        <span className="font-mono tabular-nums">
                          {formatDateId(rental.start_date)} – {formatDateId(rental.due_date)}
                        </span>
                      </p>
                      <p className="font-mono text-lg font-bold text-white mt-1 tabular-nums">
                        {formatRupiah(rental.total_amount)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Metode: {rental.payment?.payment_method || '-'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedRentalId(rental.rental_id)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-xs font-semibold text-white hover:border-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Detail & Invoice</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <RentalDetailModal
        rental={selectedRental}
        onClose={() => setSelectedRentalId(null)}
        onPayNow={handlePayNow}
        onCancelRental={handleCancelRental}
        actionLoading={actionLoading}
      />
    </section>
  );
}
