import { useMemo, useState } from 'react';
import { ArrowRight, ExternalLink, MapPin, Phone, Plus, Search } from 'lucide-react';
import type { CartItem, Product, RentalLocation } from '../types';
import {
  formatRupiah,
  getProductCartCapacity,
  getProductImage,
  HERO_IMAGE_URL,
} from '../utils/format';
import {
  DELIVERY_OUTSIDE_BASE_FEE,
  DELIVERY_OUTSIDE_FEE_PER_KM,
} from '../../../shared/serviceZone.js';
import { LocationMap } from './LocationMap';
import { ProductImage } from './ProductImage';

interface CatalogViewProps {
  products: Product[];
  locations: RentalLocation[];
  cartItems: CartItem[];
  loading: boolean;
  error: string | null;
  onAddToCart: (product: Product) => void;
  onOpenCart: () => void;
}

type CatalogFilter = 'all' | 'jersey' | 'ball';

export function CatalogView({
  products,
  locations,
  cartItems,
  loading,
  error,
  onAddToCart,
  onOpenCart,
}: CatalogViewProps) {
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (filter !== 'all' && p.product_type !== filter) return false;
      if (!q) return true;
      return (
        p.product_name.toLowerCase().includes(q) ||
        (p.team_name || '').toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.color || '').toLowerCase().includes(q)
      );
    });
  }, [products, filter, searchQuery]);

  const startingJerseyPrice = useMemo(
    () =>
      products
        .filter((product) => product.product_type === 'jersey')
        .reduce((lowest, product) => Math.min(lowest, product.rental_price), Infinity),
    [products]
  );

  function getQtyInCart(productId: number): number {
    return cartItems.find((i) => i.product.product_id === productId)?.quantity || 0;
  }

  return (
    <div className="space-y-16 pb-16">
      {/* Storefront Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6 py-2">
            <p className="text-sm font-medium text-amber-400">
              Pangkalpinang · Bangka Belitung
            </p>
            <h1
              className="font-display font-bold text-white tracking-tight leading-[1.1] max-w-xl"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
            >
              Perlengkapan Futsal Siap Tanding untuk Tim Anda
            </h1>
            <p className="text-base text-slate-300 leading-relaxed max-w-xl">
              Sewa setelan jersey tim dry-fit bersih dan bola futsal standar turnamen di Pangkalpinang.
              Pesan daring, ambil langsung di Toko Utama atau cabang terdekat.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href="#katalog-produk"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Lihat Katalog</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#lokasi-toko"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-700 text-slate-200 font-medium text-sm hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <span>Cek Lokasi Outlet</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-2xl overflow-hidden border border-slate-800 bg-slate-900">
              <ProductImage
                src={HERO_IMAGE_URL}
                alt="Jersey dan bola futsal di ruang ganti Pangkalpinang"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080d1a]/85 via-[#080d1a]/25 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs text-amber-300 font-medium">Outlet Utama Pangkalpinang</p>
                  <p className="text-sm sm:text-base font-semibold text-white mt-0.5">
                    Jl. Jenderal Sudirman No. 48 · Buka 08.00 – 22.00 WIB
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 3-Column Store Info Strip */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 border border-slate-800 rounded-2xl bg-[#0f172a]/85 divide-y md:divide-y-0 md:divide-x divide-slate-800">
          <div className="p-5 sm:p-6">
            <p className="text-xs font-medium text-slate-400">Tarif Harian Transparan</p>
            <p className="font-mono text-lg font-bold text-white mt-1 tabular-nums">
              {Number.isFinite(startingJerseyPrice)
                ? `Mulai ${formatRupiah(startingJerseyPrice)} / jersey / hari`
                : 'Harga mengikuti produk yang tersedia'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Tanpa biaya tersembunyi, denda hanya berlaku jika melewati batas kembali.
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs font-medium text-slate-400">Standar Kebersihan</p>
            <p className="font-display text-lg font-bold text-white mt-1">
              Cuci & Sterilisasi Setiap Sewa
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Setiap jersey dicuci higienis dan bola dicek tekanan anginnya sebelum diserahkan.
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs font-medium text-slate-400">Jaringan Pengambilan</p>
            <p className="font-display text-lg font-bold text-white mt-1 tabular-nums">
              {locations.length} Outlet di Pangkalpinang
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Jumlah outlet mengikuti lokasi yang tersimpan di database.
            </p>
          </div>
        </div>
      </section>

      {/* Pangkalpinang Pickup Locations */}
      <section id="lokasi-toko" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="border-b border-slate-800/80 pb-4">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Outlet Pengambilan di Pangkalpinang
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Zona layanan mengikuti area administratif Pangkalpinang. Pengantaran di dalamnya gratis.
            Di luar zona, biaya mulai{' '}
            {formatRupiah(DELIVERY_OUTSIDE_BASE_FEE)} + {formatRupiah(DELIVERY_OUTSIDE_FEE_PER_KM)} per
            km dari batas zona.
          </p>
        </div>

        {locations.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.55fr)] gap-6">
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0f172a] min-h-[420px]">
              <LocationMap locations={locations} />
            </div>

            <div className="space-y-3">
              {locations.map((loc) => {
                const latitude = Number(loc.latitude);
                const longitude = Number(loc.longitude);
                const locationMapUrl =
                  Number.isFinite(latitude) && Number.isFinite(longitude)
                    ? `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`
                    : `https://www.openstreetmap.org/search?query=${encodeURIComponent(loc.address)}`;
                return (
                  <article
                    key={loc.location_id}
                    className="p-5 rounded-2xl border border-slate-800 bg-[#0f172a]/85"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-base font-bold text-white">{loc.location_name}</h3>
                      <MapPin className="w-5 h-5 shrink-0 text-amber-400" />
                    </div>
                    <p className="mt-2 text-sm text-slate-300 leading-relaxed">{loc.address}</p>
                    <span className="mt-3 flex w-fit items-center gap-1.5 text-xs text-emerald-400">
                      <Phone className="w-3.5 h-3.5" />
                      {loc.phone_number}
                    </span>
                    <a
                      href={locationMapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 flex w-fit items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200"
                    >
                      Buka di OpenStreetMap
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-6 rounded-2xl border border-slate-800 bg-[#0f172a]/85 text-sm text-slate-400">
            Belum ada lokasi outlet yang tersedia.
          </div>
        )}
      </section>

      {/* Catalog Section */}
      <section id="katalog-produk" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Katalog Jersey & Bola Futsal
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Pilih perlengkapan yang tersedia dan tambahkan ke keranjang sewa Anda.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari tim, merek, warna..."
                className="w-full sm:w-56 pl-9 pr-3 py-2 rounded-xl bg-[#0f172a] border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Interactive Segmented Filter Tabs */}
            <div className="flex items-center gap-1 p-1 bg-[#0f172a] border border-slate-800 rounded-xl">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'jersey', label: 'Jersey Futsal' },
                  { id: 'ball', label: 'Bola Futsal' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === tab.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="rounded-2xl border border-slate-800 bg-[#0f172a]/70 animate-pulse"
              >
                <div className="p-5 space-y-3">
                  <div className="h-3 w-1/2 bg-slate-800 rounded" />
                  <div className="h-5 w-3/4 bg-slate-800 rounded" />
                  <div className="h-9 w-full bg-slate-800 rounded-xl mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-16 text-center rounded-2xl border border-slate-800 bg-[#0f172a]/50">
            <p className="text-base font-semibold text-slate-300">
              Produk tidak ditemukan untuk pencarian Anda
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setSearchQuery('');
              }}
              className="mt-3 px-4 py-2 rounded-lg border border-slate-700 text-xs font-medium text-amber-300 hover:border-amber-400 cursor-pointer"
            >
              Reset Filter Katalog
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => {
              const qtyInCart = getQtyInCart(product.product_id);
              const cartCapacity = getProductCartCapacity(product);
              const outOfStock = cartCapacity <= 0;
              const maxReached = qtyInCart >= cartCapacity;

              return (
                <article
                  key={product.product_id}
                  className="flex flex-col rounded-2xl border border-slate-800 bg-[#0f172a]/90 hover:border-slate-700 hover:-translate-y-0.5 transition-all duration-200"
                >
                  <div className="h-64 overflow-hidden rounded-t-2xl bg-slate-950">
                    <ProductImage
                      src={getProductImage(product)}
                      alt={product.product_name}
                      productType={product.product_type}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      {/* Clean unboxed metadata with typographic separators */}
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                        <span>
                          {product.product_type === 'jersey' ? 'Jersey Futsal' : 'Bola Futsal'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {product.product_type === 'jersey' ? product.team_name : product.brand}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {product.product_type === 'jersey' ? product.size : product.ball_size}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-semibold text-white leading-snug">
                        {product.product_name}
                      </h3>

                      <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                        {product.description}
                      </p>
                      {product.product_type === 'jersey' &&
                        product.location_stocks &&
                        product.location_stocks.length > 0 && (
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            Stok per outlet:{' '}
                            {product.location_stocks
                              .map(
                                (stock) =>
                                  `${stock.location_name}: ${stock.stock_total} jersey`
                              )
                              .join(' · ')}
                          </p>
                        )}
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-800/80">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <span className="font-mono text-base font-bold text-amber-400 tabular-nums">
                            {formatRupiah(product.rental_price)}
                          </span>
                          <span className="text-xs text-slate-400">
                            {product.product_type === 'jersey' ? ' / jersey / hari' : ' / hari'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={outOfStock || maxReached}
                          onClick={() => onAddToCart(product)}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>
                            {outOfStock
                              ? 'Stok Habis'
                              : maxReached
                              ? 'Batas Stok di Keranjang'
                              : 'Tambah ke Keranjang'}
                          </span>
                        </button>
                        {qtyInCart > 0 && (
                          <button
                            type="button"
                            onClick={onOpenCart}
                            className="px-3 py-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 font-mono text-xs font-semibold tabular-nums hover:bg-emerald-500/20 transition-colors cursor-pointer"
                          >
                            {qtyInCart} di keranjang
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

    </div>
  );
}
