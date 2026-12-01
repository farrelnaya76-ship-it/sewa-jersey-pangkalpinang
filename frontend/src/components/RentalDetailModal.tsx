import { CheckCircle2, CreditCard, MapPin, RotateCcw, X, XCircle } from 'lucide-react';
import type { Rental } from '../types';
import {
  calculateDaysInclusive,
  formatDateId,
  formatRupiah,
  getPaymentStatusMeta,
  getRentalStatusMeta,
  getReturnStatusMeta,
} from '../utils/format';

interface RentalDetailModalProps {
  rental: Rental | null;
  onClose: () => void;
  onPayNow: (rentalId: number) => Promise<void>;
  onCancelRental: (rentalId: number) => Promise<void>;
  actionLoading: boolean;
}

export function RentalDetailModal({
  rental,
  onClose,
  onPayNow,
  onCancelRental,
  actionLoading,
}: RentalDetailModalProps) {
  if (!rental) return null;

  const rentalStatusMeta = getRentalStatusMeta(rental.rental_status);
  const paymentStatusMeta = getPaymentStatusMeta(rental.payment?.payment_status || 'pending');
  const days = calculateDaysInclusive(rental.start_date, rental.due_date);
  const canPay =
    rental.payment?.payment_status === 'pending' && rental.rental_status !== 'cancelled';
  const canCancel = rental.rental_status === 'pending';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-xs" onClick={onClose} />

      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-800 bg-[#0b1222] shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 bg-[#0b1222]/95 backdrop-blur-md px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-amber-400">INVOICE PENYEWAAN DIGITAL</p>
            <h2 className="font-display text-xl font-bold text-white">
              Pesanan <span className="font-mono">#RNT-{rental.rental_id}</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Invoice"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* Status Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/70">
              <p className="text-[11px] text-slate-400 mb-1.5">Status Penyewaan</p>
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold ${rentalStatusMeta.classes}`}
              >
                {rentalStatusMeta.label}
              </span>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/70">
              <p className="text-[11px] text-slate-400 mb-1.5">
                Status Pembayaran ({rental.payment?.payment_method || '-'})
              </p>
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold ${paymentStatusMeta.classes}`}
              >
                {paymentStatusMeta.label}
              </span>
            </div>
          </div>

          {/* Schedule & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-y border-slate-800/80 py-4">
            <div className="space-y-1">
              <p className="text-xs text-slate-400">Periode Penyewaan ({days} hari)</p>
              <p className="font-mono text-white font-medium tabular-nums">
                {formatDateId(rental.start_date)} — {formatDateId(rental.due_date)}
              </p>
              <p className="text-xs text-slate-500">
                Dipesan pada {formatDateId(rental.rental_date)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                {rental.fulfillment_method === 'delivery'
                  ? 'Alamat Pengantaran'
                  : 'Outlet Pengambilan'}
              </p>
              {rental.fulfillment_method === 'delivery' ? (
                <>
                  <p className="font-semibold text-white">{rental.delivery_address}</p>
                  <p className="text-xs text-slate-400">
                    Dikirim dari outlet {rental.location_name}
                  </p>
                </>
              ) : (
                <>
                  <p className="font-semibold text-white">{rental.location_name}</p>
                  <p className="text-xs text-slate-400">{rental.location_address}</p>
                </>
              )}
            </div>
          </div>

          {/* Itemized Breakdown */}
          <div>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
              Rincian Item Disewa
            </h3>
            <div className="border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800">
              {rental.items.map((item) => (
                <div
                  key={item.rental_item_id}
                  className="p-3.5 bg-slate-900/50 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{item.product_name}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {item.product_type === 'jersey'
                        ? `${item.team_name || ''} · Ukuran ${item.size || '-'}`
                        : `${item.brand || ''} · ${item.ball_size || '-'}`}{' '}
                      · <span className="font-mono">{item.quantity} unit</span> ×{' '}
                      <span className="font-mono">{formatRupiah(item.price_per_item)}</span>/hari ×{' '}
                      <span className="font-mono">{days} hari</span>
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-white tabular-nums shrink-0">
                    {formatRupiah(item.subtotal)}
                  </span>
                </div>
              ))}
              {rental.delivery_fee > 0 && (
                <div className="p-3.5 bg-slate-900/50 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-white">Biaya Pengantaran</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Estimasi jarak dari outlet terdekat
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-white tabular-nums shrink-0">
                    {formatRupiah(rental.delivery_fee)}
                  </span>
                </div>
              )}
              <div className="p-4 bg-slate-950/70 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-300">Total Pembayaran</span>
                <span className="font-mono text-lg font-bold text-amber-400 tabular-nums">
                  {formatRupiah(rental.total_amount)}
                </span>
              </div>
            </div>
          </div>

          {/* Return Inspection Section */}
          {rental.return_record && (
            <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/70 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                  <RotateCcw className="w-4 h-4 text-emerald-400" />
                  <span>Hasil Pemeriksaan Pengembalian</span>
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-semibold ${
                    getReturnStatusMeta(rental.return_record.return_status).classes
                  }`}
                >
                  {getReturnStatusMeta(rental.return_record.return_status).label}
                </span>
              </div>
              <p className="text-xs text-slate-300">{rental.return_record.condition_notes}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs text-slate-400">
                <span>Dikembalikan: {formatDateId(rental.return_record.return_date)}</span>
                <span className="font-mono tabular-nums text-white">
                  Denda Keterlambatan: {formatRupiah(rental.return_record.late_fee)}
                </span>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          {(canPay || canCancel) && (
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              {canPay && (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => onPayNow(rental.rental_id)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>
                    {actionLoading ? 'Memproses...' : 'Konfirmasi & Bayar Sekarang'}
                  </span>
                </button>
              )}
              {canCancel && (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => onCancelRental(rental.rental_id)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 font-semibold text-sm hover:bg-rose-500/20 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Batalkan Sewa</span>
                </button>
              )}
            </div>
          )}

          {rental.payment?.payment_status === 'paid' && (
            <div className="flex items-center gap-2 text-xs text-emerald-300 pt-1">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Pembayaran telah lunas pada {formatDateId(rental.payment.payment_date)}.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
