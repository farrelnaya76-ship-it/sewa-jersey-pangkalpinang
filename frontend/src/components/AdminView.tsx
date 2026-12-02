import { useState, type FormEvent } from 'react';
import { PackagePlus, RotateCcw, X } from 'lucide-react';
import { api } from '../services/api';
import type {
  PaymentStatus,
  Product,
  ProductStatus,
  ProductType,
  Rental,
  RentalStatus,
  ReturnStatus,
} from '../types';
import {
  formatDateId,
  formatRupiah,
  getPaymentStatusMeta,
  getRentalStatusMeta,
} from '../utils/format';

interface AdminViewProps {
  rentals: Rental[];
  inventory: Product[];
  loading: boolean;
  onRefreshAll: () => Promise<void>;
}

export function AdminView({ rentals, inventory, loading, onRefreshAll }: AdminViewProps) {
  const [activeTab, setActiveTab] = useState<'rentals' | 'inventory'>('rentals');
  const [statusFilter, setStatusFilter] = useState<'all' | RentalStatus>('all');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Return modal state
  const [returnTarget, setReturnTarget] = useState<Rental | null>(null);
  const [returnStatus, setReturnStatus] = useState<ReturnStatus>('good');
  const [lateFee, setLateFee] = useState('0');
  const [conditionNotes, setConditionNotes] = useState(
    'Seluruh perlengkapan lengkap dan dalam kondisi baik.'
  );

  // New Product modal state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodType, setProdType] = useState<ProductType>('jersey');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPrice, setProdPrice] = useState('35000');
  const [prodStockTotal, setProdStockTotal] = useState('10');
  const [teamName, setTeamName] = useState('');
  const [jerseyColor, setJerseyColor] = useState('');
  const [ballSize, setBallSize] = useState('Size 4');
  const [ballBrand, setBallBrand] = useState('');

  const filteredRentals =
    statusFilter === 'all' ? rentals : rentals.filter((r) => r.rental_status === statusFilter);

  const stats = {
    total: rentals.length,
    pending: rentals.filter((r) => r.rental_status === 'pending').length,
    activeRent: rentals.filter((r) => r.rental_status === 'rented').length,
    completed: rentals.filter((r) => r.rental_status === 'completed').length,
  };

  async function handleStatusChange(
    rentalId: number,
    payload: { rental_status?: RentalStatus; payment_status?: PaymentStatus }
  ) {
    setBusyId(rentalId);
    setError(null);
    setFeedback(null);
    try {
      const res = await api.updateAdminRentalStatus(rentalId, payload);
      setFeedback(res.message);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleProcessReturn(e: FormEvent) {
    e.preventDefault();
    if (!returnTarget) return;
    setBusyId(returnTarget.rental_id);
    setError(null);
    setFeedback(null);
    try {
      const res = await api.processAdminReturn({
        rental_id: returnTarget.rental_id,
        condition_notes: conditionNotes,
        late_fee: Number(lateFee || 0),
        return_status: returnStatus,
      });
      setFeedback(res.message);
      setReturnTarget(null);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses pengembalian.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const total = Number(prodStockTotal);
      const res = await api.createAdminProduct({
        product_name: prodName,
        product_type: prodType,
        description: prodDesc,
        rental_price: Number(prodPrice),
        status: 'active',
        team_name: prodType === 'jersey' ? teamName : undefined,
        size: prodType === 'jersey' ? 'All Size' : undefined,
        color: prodType === 'jersey' ? jerseyColor : undefined,
        ball_size: prodType === 'ball' ? ballSize : undefined,
        brand: prodType === 'ball' ? ballBrand : undefined,
        stock_total: total,
        stock_available: total,
      });
      setFeedback(res.message);
      setShowAddProduct(false);
      setProdName('');
      setProdDesc('');
      setTeamName('');
      setJerseyColor('');
      setBallBrand('');
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah produk baru.');
    }
  }

  async function handleToggleProductStatus(product: Product) {
    const nextStatus: ProductStatus = product.status === 'active' ? 'inactive' : 'active';
    setError(null);
    setFeedback(null);
    try {
      const res = await api.updateAdminProduct(product.product_id, { status: nextStatus });
      setFeedback(res.message);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status produk.');
    }
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Header & Workspace Switch */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-amber-400">Panel Pengelola Toko</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            Manajemen Pesanan & Inventaris
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0f172a] border border-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('rentals')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'rentals'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Kelola Pesanan ({rentals.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'inventory'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Inventaris Jersey & Bola ({inventory.length})
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-800 rounded-2xl bg-[#0f172a]/85 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-400">Total Transaksi Sewa</p>
          <p className="font-mono text-2xl font-bold text-white mt-1 tabular-nums">{stats.total}</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-400">Menunggu Konfirmasi</p>
          <p className="font-mono text-2xl font-bold text-amber-400 mt-1 tabular-nums">
            {stats.pending}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-400">Sedang Disewa</p>
          <p className="font-mono text-2xl font-bold text-sky-400 mt-1 tabular-nums">
            {stats.activeRent}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-400">Selesai & Kembali</p>
          <p className="font-mono text-2xl font-bold text-emerald-400 mt-1 tabular-nums">
            {stats.completed}
          </p>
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

      {activeTab === 'rentals' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0f172a] border border-slate-800 rounded-xl w-fit">
            {(['all', 'pending', 'confirmed', 'rented', 'completed', 'cancelled'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-slate-800 text-amber-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {st === 'all' ? 'Semua' : st}
                </button>
              )
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0f172a]/90 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-4">ID Sewa</th>
                  <th className="py-3.5 px-4">Pelanggan</th>
                  <th className="py-3.5 px-4">Perlengkapan</th>
                  <th className="py-3.5 px-4">Periode & Outlet</th>
                  <th className="py-3.5 px-4 text-right">Total</th>
                  <th className="py-3.5 px-4">Pembayaran</th>
                  <th className="py-3.5 px-4">Status Sewa</th>
                  <th className="py-3.5 px-4 text-right">Aksi Pengembalian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      Memuat daftar pesanan...
                    </td>
                  </tr>
                ) : filteredRentals.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      Belum ada pesanan untuk status ini.
                    </td>
                  </tr>
                ) : (
                  filteredRentals.map((rental) => {
                    const pStatus = rental.payment?.payment_status || 'pending';
                    const rMeta = getRentalStatusMeta(rental.rental_status);
                    const pMeta = getPaymentStatusMeta(pStatus);
                    const isBusy = busyId === rental.rental_id;

                    return (
                      <tr key={rental.rental_id} className="hover:bg-slate-900/50 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-xs font-bold text-amber-400 tabular-nums">
                          #RNT-{rental.rental_id}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-white">{rental.customer_name}</p>
                          <p className="text-xs font-mono text-slate-400">{rental.customer_phone}</p>
                        </td>
                        <td className="py-3.5 px-4 max-w-[220px]">
                          {rental.items.map((item) => (
                            <p key={item.rental_item_id} className="text-xs text-slate-300 truncate">
                              <span className="font-mono text-slate-400">{item.quantity}×</span>{' '}
                              {item.product_name}
                            </p>
                          ))}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-xs font-mono text-slate-200 tabular-nums">
                            {formatDateId(rental.start_date)} – {formatDateId(rental.due_date)}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {rental.fulfillment_method === 'delivery'
                              ? `Antar: ${rental.delivery_address}`
                              : `Ambil: ${rental.location_name}`}
                          </p>
                          {rental.delivery_fee > 0 && (
                            <p className="text-[11px] text-amber-300 mt-0.5">
                              Biaya antar {formatRupiah(rental.delivery_fee)}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-white tabular-nums">
                          {formatRupiah(rental.total_amount)}
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            aria-label={`Status pembayaran #RNT-${rental.rental_id}`}
                            disabled={isBusy}
                            value={pStatus}
                            onChange={(e) =>
                              handleStatusChange(rental.rental_id, {
                                payment_status: e.target.value as PaymentStatus,
                              })
                            }
                            className={`px-2 py-1 rounded-lg border text-xs font-semibold bg-slate-950 cursor-pointer ${pMeta.classes}`}
                          >
                            <option value="pending">pending (Belum Dibayar)</option>
                            <option value="paid">paid (Lunas)</option>
                            <option value="failed">failed (Gagal)</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            aria-label={`Status sewa #RNT-${rental.rental_id}`}
                            disabled={isBusy}
                            value={rental.rental_status}
                            onChange={(e) =>
                              handleStatusChange(rental.rental_id, {
                                rental_status: e.target.value as RentalStatus,
                              })
                            }
                            className={`px-2 py-1 rounded-lg border text-xs font-semibold bg-slate-950 cursor-pointer ${rMeta.classes}`}
                          >
                            <option value="pending">pending</option>
                            <option value="confirmed">confirmed</option>
                            <option value="rented">rented</option>
                            <option value="completed">completed</option>
                            <option value="cancelled">cancelled</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {rental.return_record ? (
                            <span className="text-xs text-emerald-300 font-medium">
                              Sudah Kembali ({rental.return_record.return_status})
                            </span>
                          ) : rental.rental_status === 'cancelled' ? (
                            <span className="text-xs text-slate-500">Dibatalkan</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setReturnTarget(rental);
                                setReturnStatus('good');
                                setLateFee('0');
                                setConditionNotes(
                                  'Seluruh perlengkapan lengkap dan dalam kondisi baik.'
                                );
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/25 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Proses Kembali</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowAddProduct(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400 transition-colors cursor-pointer"
            >
              <PackagePlus className="w-4 h-4" />
              <span>Tambah Jersey / Bola Baru</span>
            </button>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0f172a]/90 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-4">ID</th>
                  <th className="py-3.5 px-4">Produk</th>
                  <th className="py-3.5 px-4">Tipe & Spesifikasi</th>
                  <th className="py-3.5 px-4 text-right">Harga / Hari</th>
                  <th className="py-3.5 px-4 text-right">Stok per Outlet</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Kontrol</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {inventory.map((item) => (
                  <tr key={item.product_id} className="hover:bg-slate-900/50 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-400 tabular-nums">
                      #{item.product_id}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-white">{item.product_name}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-300">
                      {item.product_type === 'jersey'
                        ? `Jersey · ${item.team_name} · ${item.size} · ${item.color}`
                        : `Bola · ${item.brand} · ${item.ball_size}`}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-amber-400 font-semibold tabular-nums">
                      {formatRupiah(item.rental_price)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white">
                      {item.product_type === 'jersey' && item.location_stocks?.length ? (
                        <div className="space-y-1">
                          {item.location_stocks.map((stock) => (
                            <p key={stock.location_id} className="text-xs">
                              <span className="text-slate-400">{stock.location_name}: </span>
                              {stock.stock_available} / {stock.stock_total}
                            </p>
                          ))}
                        </div>
                      ) : (
                        `${item.stock_available} / ${item.stock_total}`
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-md border text-xs font-semibold ${
                          item.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleProductStatus(item)}
                        className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-200 hover:border-amber-400 cursor-pointer"
                      >
                        {item.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Return Inspection Modal */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setReturnTarget(null)}
          />
          <form
            onSubmit={handleProcessReturn}
            className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0b1222] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="font-display text-lg font-bold text-white">
                Proses Pengembalian <span className="font-mono text-amber-400">#RNT-{returnTarget.rental_id}</span>
              </h2>
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Kondisi Perlengkapan
              </label>
              <select
                value={returnStatus}
                onChange={(e) => setReturnStatus(e.target.value as ReturnStatus)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              >
                <option value="good">good — Baik & Lengkap</option>
                <option value="damaged">damaged — Rusak</option>
                <option value="lost">lost — Hilang</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Denda Keterlambatan / Kerusakan (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={lateFee}
                onChange={(e) => setLateFee(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-white"
              />
              {prodType === 'jersey' && (
                <p className="mt-1 text-[11px] text-slate-400">
                  Jumlah ini akan tersedia di setiap outlet aktif.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Catatan Pemeriksaan Petugas
              </label>
              <textarea
                rows={3}
                value={conditionNotes}
                onChange={(e) => setConditionNotes(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busyId === returnTarget.rental_id}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-semibold hover:bg-emerald-400 cursor-pointer"
              >
                Simpan Pengembalian
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setShowAddProduct(false)}
          />
          <form
            onSubmit={handleCreateProduct}
            className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-800 bg-[#0b1222] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="font-display text-lg font-bold text-white">Tambah Produk Inventaris</h2>
              <button
                type="button"
                onClick={() => setShowAddProduct(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Tipe Produk</label>
                <select
                  value={prodType}
                  onChange={(e) => setProdType(e.target.value as ProductType)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                >
                  <option value="jersey">Jersey Futsal</option>
                  <option value="ball">Bola Futsal</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Harga Sewa / Hari (Rp)
                </label>
                <input
                  type="number"
                  required
                  min={1000}
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Nama Produk</label>
              <input
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder={
                  prodType === 'jersey'
                    ? 'Contoh: Jersey Sriwijaya Gold Edition'
                    : 'Contoh: Bola Futsal Molten Pro'
                }
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>

            {prodType === 'jersey' ? (
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Nama Tim</label>
                  <input
                    type="text"
                    required
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="Tim PKP"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Ukuran</label>
                  <div className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                    All Size
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Warna</label>
                  <input
                    type="text"
                    required
                    value={jerseyColor}
                    onChange={(e) => setJerseyColor(e.target.value)}
                    placeholder="Navy Emas"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Merek Bola</label>
                  <input
                    type="text"
                    required
                    value={ballBrand}
                    onChange={(e) => setBallBrand(e.target.value)}
                    placeholder="Specs / Ortuseight"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Ukuran Bola
                  </label>
                  <input
                    type="text"
                    required
                    value={ballSize}
                    onChange={(e) => setBallSize(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {prodType === 'jersey' ? 'Jumlah Stok per Outlet' : 'Jumlah Stok Total'}
              </label>
              <input
                type="number"
                required
                min={1}
                value={prodStockTotal}
                onChange={(e) => setProdStockTotal(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Deskripsi</label>
              <textarea
                rows={2}
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                placeholder="Keterangan bahan, jahitan, atau standar turnamen..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAddProduct(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 cursor-pointer"
              >
                Simpan ke Katalog
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
