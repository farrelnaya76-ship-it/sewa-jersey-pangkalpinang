import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  LocateFixed,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type { CartItem, PaymentMethod, Rental, RentalLocation, User } from '../types';
import {
  calculateDaysInclusive,
  formatRupiah,
  getProductCartCapacity,
  getProductImage,
} from '../utils/format';
import {
  calculateDeliveryFee,
  DELIVERY_OUTSIDE_BASE_FEE,
  DELIVERY_OUTSIDE_FEE_PER_KM,
  getDistanceToServiceZoneKm,
  isWithinServiceZone,
} from '../../../shared/serviceZone.js';
import { LocationMap } from './LocationMap';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  locations: RentalLocation[];
  user: User | null;
  onUpdateQty: (productId: number, quantity: number) => void;
  onRemoveItem: (productId: number) => void;
  onClearCart: () => void;
  onRequireAuth: () => void;
  onCheckoutSuccess: (rental: Rental) => void;
}

function getTodayDateString(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

type FulfillmentMethod = 'pickup' | 'delivery';

interface DeliveryPoint {
  latitude: number;
  longitude: number;
}

interface ProductAvailability {
  stock_available: number;
  can_rent: boolean;
}

interface ReverseGeocodeResponse {
  display_name?: unknown;
  address?: Record<string, unknown>;
}

interface ResolvedDeliveryAddress {
  address: string;
  streetNotice: string | null;
}

const REVERSE_GEOCODE_INTERVAL_MS = 1100;

function waitForReverseGeocodeInterval(signal: AbortSignal, lastRequestAt: number) {
  const delay = Math.max(0, REVERSE_GEOCODE_INTERVAL_MS - (Date.now() - lastRequestAt));
  if (delay === 0) return Promise.resolve();

  return new Promise<void>((resolve, reject) => {
    let timeout: number;
    const handleAbort = () => {
      window.clearTimeout(timeout);
      reject(new DOMException('Reverse geocoding was cancelled.', 'AbortError'));
    };

    timeout = window.setTimeout(() => {
      signal.removeEventListener('abort', handleAbort);
      resolve();
    }, delay);
    signal.addEventListener('abort', handleAbort, { once: true });
    if (signal.aborted) handleAbort();
  });
}

async function getDeliveryAddress(
  point: DeliveryPoint,
  signal: AbortSignal
): Promise<ResolvedDeliveryAddress> {
  const query = new URLSearchParams({
    format: 'jsonv2',
    lat: String(point.latitude),
    lon: String(point.longitude),
    zoom: '18',
    addressdetails: '1',
    'accept-language': 'id',
  });
  const response = await fetch(
    `https://nominatim.openstreetmap.org/reverse?${query.toString()}`,
    {
      headers: { Accept: 'application/json' },
      signal,
    }
  );

  if (!response.ok) {
    throw new Error(`Layanan alamat merespons dengan status ${response.status}.`);
  }

  const result = (await response.json()) as ReverseGeocodeResponse;
  if (typeof result.display_name !== 'string' || !result.display_name.trim()) {
    throw new Error('Alamat tidak tersedia untuk titik ini.');
  }

  const displayName = result.display_name.trim();
  const addressStreet = [
    result.address?.road,
    result.address?.pedestrian,
    result.address?.footway,
    result.address?.cycleway,
  ].find((street): street is string => typeof street === 'string' && street.trim().length > 0);

  if (addressStreet) {
    const streetName = addressStreet.trim();
    const address = displayName.toLocaleLowerCase().includes(streetName.toLocaleLowerCase())
      ? displayName
      : `${streetName}, ${displayName}`;

    return {
      address: address.slice(0, 500),
      streetNotice: null,
    };
  }

  return {
    address: displayName.slice(0, 500),
    streetNotice:
      'Nama jalan belum tercatat tepat di titik ini pada OpenStreetMap. Tambahkan nama jalan atau patokan secara manual.',
  };
}

function getDistanceKm(from: DeliveryPoint, to: DeliveryPoint): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(to.latitude - from.latitude);
  const longitudeDelta = radians(to.longitude - from.longitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(from.latitude)) *
      Math.cos(radians(to.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function getNearestLocation(locations: RentalLocation[], point: DeliveryPoint) {
  return locations.reduce<RentalLocation | null>((nearest, location) => {
    const latitude = Number(location.latitude);
    const longitude = Number(location.longitude);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return nearest;
    }

    if (!nearest) return location;
    const distance = getDistanceKm(point, { latitude, longitude });
    const nearestDistance = getDistanceKm(point, {
      latitude: Number(nearest.latitude),
      longitude: Number(nearest.longitude),
    });
    return distance < nearestDistance ? location : nearest;
  }, null);
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  locations,
  user,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onRequireAuth,
  onCheckoutSuccess,
}: CartDrawerProps) {
  const [startDate, setStartDate] = useState(getTodayDateString(0));
  const [dueDate, setDueDate] = useState(getTodayDateString(1));
  const [locationId, setLocationId] = useState<number>(locations[0]?.location_id || 1);
  const [fulfillmentMethod, setFulfillmentMethod] = useState<FulfillmentMethod>('pickup');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryPoint, setDeliveryPoint] = useState<DeliveryPoint | null>(null);
  const [lookingUpDeliveryAddress, setLookingUpDeliveryAddress] = useState(false);
  const [deliveryAddressLookupError, setDeliveryAddressLookupError] = useState<string | null>(
    null
  );
  const [deliveryStreetNotice, setDeliveryStreetNotice] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const reverseGeocodeController = useRef<AbortController | null>(null);
  const lastReverseGeocodeAt = useRef(0);
  const paymentMethod: PaymentMethod = 'Tunai di Toko';
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdRental, setCreatedRental] = useState<Rental | null>(null);
  const [availability, setAvailability] = useState<Record<number, ProductAvailability>>({});
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);

  useEffect(() => {
    if (locations.length > 0 && !locations.some((l) => l.location_id === locationId)) {
      setLocationId(locations[0].location_id);
    }
  }, [locations, locationId]);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(
    () => () => {
      reverseGeocodeController.current?.abort();
    },
    []
  );

  useEffect(() => {
    if (!isOpen || items.length === 0) {
      setAvailability({});
      setAvailabilityError(null);
      setAvailabilityLoading(false);
      return;
    }

    if (!startDate || !dueDate || dueDate < startDate) {
      setAvailability({});
      setAvailabilityError(null);
      setAvailabilityLoading(false);
      return;
    }

    let isCurrentRequest = true;
    setAvailability({});
    setAvailabilityError(null);
    setAvailabilityLoading(true);

    api
      .checkProductAvailability({
        start_date: startDate,
        due_date: dueDate,
        location_id: locationId,
        items: items.map((item) => ({
          product_id: item.product.product_id,
          quantity: item.quantity,
        })),
      })
      .then(({ availability: results }) => {
        if (!isCurrentRequest) return;
        setAvailability(
          results.reduce<Record<number, ProductAvailability>>((result, item) => {
            result[item.product_id] = {
              stock_available: item.stock_available,
              can_rent: item.can_rent,
            };
            return result;
          }, {})
        );
      })
      .catch((availabilityRequestError) => {
        if (!isCurrentRequest) return;
        setAvailabilityError(
          availabilityRequestError instanceof Error
            ? availabilityRequestError.message
            : 'Gagal memeriksa ketersediaan produk.'
        );
      })
      .finally(() => {
        if (isCurrentRequest) setAvailabilityLoading(false);
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [isOpen, items, startDate, dueDate, locationId]);

  const selectedLocation = locations.find((location) => location.location_id === locationId);
  const nearestDeliveryLocation = deliveryPoint
    ? getNearestLocation(locations, deliveryPoint)
    : null;
  const deliveryDistanceFromZoneKm = deliveryPoint
    ? getDistanceToServiceZoneKm(deliveryPoint.latitude, deliveryPoint.longitude)
    : null;
  const deliveryIsWithinZone = deliveryPoint
    ? isWithinServiceZone(deliveryPoint.latitude, deliveryPoint.longitude)
    : false;
  const deliveryFee =
    fulfillmentMethod === 'delivery' && deliveryDistanceFromZoneKm !== null
      ? calculateDeliveryFee(deliveryDistanceFromZoneKm, deliveryIsWithinZone)
      : 0;

  const days = calculateDaysInclusive(startDate, dueDate);
  const totalAmount = items.reduce(
    (sum, item) => sum + item.product.rental_price * item.quantity * days,
    0
  ) + deliveryFee;
  const invalidDates = new Date(dueDate) < new Date(startDate);
  const availabilityBlocking =
    availabilityLoading ||
    Boolean(availabilityError) ||
    items.some((item) => {
      const productAvailability = availability[item.product.product_id];
      return (
        !productAvailability ||
        !productAvailability.can_rent ||
        productAvailability.stock_available < item.quantity
      );
    });

  if (!isOpen) return null;

  async function handleSetDeliveryPoint(point: DeliveryPoint) {
    reverseGeocodeController.current?.abort();
    const controller = new AbortController();
    reverseGeocodeController.current = controller;

    setDeliveryPoint(point);
    setDeliveryAddress('');
    setLookingUpDeliveryAddress(true);
    setDeliveryAddressLookupError(null);
    setDeliveryStreetNotice(null);
    setError(null);

    const nearest = getNearestLocation(locations, point);
    if (nearest) setLocationId(nearest.location_id);

    try {
      await waitForReverseGeocodeInterval(controller.signal, lastReverseGeocodeAt.current);
      if (controller.signal.aborted) return;
      lastReverseGeocodeAt.current = Date.now();
      const result = await getDeliveryAddress(point, controller.signal);
      if (!controller.signal.aborted) {
        setDeliveryAddress(result.address);
        setDeliveryStreetNotice(result.streetNotice);
      }
    } catch (lookupError) {
      if (controller.signal.aborted) return;
      setDeliveryAddressLookupError(
        lookupError instanceof Error
          ? lookupError.message
          : 'Alamat tidak dapat ditemukan. Masukkan alamat secara manual.'
      );
    } finally {
      if (reverseGeocodeController.current === controller) {
        reverseGeocodeController.current = null;
        setLookingUpDeliveryAddress(false);
      }
    }
  }

  function handleUseCurrentLocation() {
    setError(null);
    if (!navigator.geolocation) {
      setError('Browser ini tidak mendukung akses lokasi. Tandai tujuan dengan klik peta.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        void handleSetDeliveryPoint(point);
        setLocating(false);
      },
      (geoError) => {
        const messages: Record<number, string> = {
          1: 'Izin lokasi ditolak. Izinkan akses lokasi di pengaturan browser, atau tandai titik di peta.',
          2: 'Lokasi saat ini tidak dapat ditemukan. Coba lagi atau tandai titik di peta.',
          3: 'Permintaan lokasi terlalu lama. Coba lagi atau tandai titik di peta.',
        };
        setError(messages[geoError.code] || 'Gagal mendapatkan lokasi saat ini.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }

  async function handleCheckout() {
    setError(null);
    if (items.length === 0) return;
    if (invalidDates) {
      setError('Tanggal selesai sewa tidak boleh sebelum tanggal mulai.');
      return;
    }
    if (
      fulfillmentMethod === 'delivery' &&
      (!deliveryAddress.trim() || !deliveryPoint || !nearestDeliveryLocation)
    ) {
      setError('Isi alamat pengantaran dan tandai lokasinya pada peta.');
      return;
    }
    if (!user) {
      onClose();
      onRequireAuth();
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createRental({
        location_id:
          fulfillmentMethod === 'delivery'
            ? nearestDeliveryLocation?.location_id || locationId
            : locationId,
        start_date: startDate,
        due_date: dueDate,
        payment_method: paymentMethod,
        fulfillment_method: fulfillmentMethod,
        delivery_address:
          fulfillmentMethod === 'delivery' ? deliveryAddress.trim() : null,
        delivery_latitude:
          fulfillmentMethod === 'delivery' ? deliveryPoint?.latitude ?? null : null,
        delivery_longitude:
          fulfillmentMethod === 'delivery' ? deliveryPoint?.longitude ?? null : null,
        items: items.map((i) => ({
          product_id: i.product.product_id,
          quantity: i.quantity,
        })),
      });
      setCreatedRental(res.rental);
      onClearCart();
      const whatsappUrl = `https://wa.me/6285371339151?text=${encodeURIComponent(
        'Halo saya sudah pesan sewa jersey nya'
      )}`;
      window.location.assign(whatsappUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat pesanan sewa.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center sm:p-4">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={() => {
          setCreatedRental(null);
          onClose();
        }}
      />

      <aside className="relative z-10 flex h-full w-full flex-col overflow-hidden bg-[#0b1222] shadow-2xl sm:h-[94vh] sm:max-h-[900px] sm:max-w-7xl sm:rounded-2xl sm:border sm:border-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="w-5 h-5 text-amber-400" />
              <h2 className="font-display text-lg font-bold text-white">Pesan Sewa Jersey</h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Atur periode sewa, pilih outlet, dan tinjau lokasinya di peta interaktif.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCreatedRental(null);
              onClose();
            }}
            aria-label="Tutup Keranjang"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 min-h-0 grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:overflow-hidden">
          {createdRental ? (
            <div className="space-y-4 py-8 text-center lg:col-span-2 lg:mx-auto lg:w-full lg:max-w-xl lg:self-center">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8 text-emerald-400" />
              </div>
              <h3 className="font-display text-xl font-bold text-white">
                Pesanan Sewa Berhasil Dibuat
              </h3>
              <p className="text-sm text-slate-400">
                Nomor Sewa{' '}
                <span className="font-mono text-amber-300 font-semibold">
                  #RNT-{createdRental.rental_id}
                </span>{' '}
                {createdRental.fulfillment_method === 'delivery'
                  ? `akan dikirim ke ${createdRental.delivery_address}.`
                  : `telah tercatat untuk diambil di ${createdRental.location_name}.`}{' '}
                Silakan lanjutkan pembayaran di halaman Riwayat Penyewaan.
              </p>
              <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 text-left space-y-2 text-sm">
                {createdRental.delivery_fee > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Biaya Pengantaran</span>
                    <span className="font-mono text-white tabular-nums">
                      {formatRupiah(createdRental.delivery_fee)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Tagihan</span>
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {formatRupiah(createdRental.total_amount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Metode Bayar</span>
                  <span className="text-slate-200">{createdRental.payment?.payment_method}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Periode Sewa</span>
                  <span className="font-mono text-xs text-slate-200">
                    {createdRental.start_date} s/d {createdRental.due_date}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = createdRental;
                  setCreatedRental(null);
                  onCheckoutSuccess(target);
                }}
                className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors cursor-pointer"
              >
                Lihat Riwayat & Bayar Sekarang
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="space-y-3 py-16 text-center lg:col-span-2 lg:self-center">
              <ShoppingBag className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-base font-semibold text-slate-300">Keranjang sewa masih kosong</p>
              <p className="text-sm text-slate-500">
                Pilih jersey tim atau bola futsal dari katalog untuk memulai penyewaan.
              </p>
            </div>
          ) : (
            <>
              <div className="min-w-0 space-y-6 px-5 py-5 sm:px-6 lg:overflow-y-auto">
              {/* Itemized List */}
              <div className="space-y-3">
                {items.map(({ product, quantity }) => (
                  <div
                    key={product.product_id}
                    className="flex gap-3 p-3 rounded-xl bg-slate-900/80 border border-slate-800"
                  >
                    <div className="w-20 h-16 rounded-lg overflow-hidden shrink-0 bg-slate-950">
                      <ProductImage
                        src={getProductImage(product)}
                        alt={product.product_name}
                        productType={product.product_type}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {product.product_name}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                        {formatRupiah(product.rental_price)} /{' '}
                        {product.product_type === 'jersey' ? 'jersey / hari' : 'hari'}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center border border-slate-700 rounded-lg bg-slate-950">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.product_id, quantity - 1)}
                            aria-label="Kurangi jumlah"
                            className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-mono font-semibold text-white tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(
                                product.product_id,
                                Math.min(getProductCartCapacity(product), quantity + 1)
                              )
                            }
                            aria-label="Tambah jumlah"
                            className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.product_id)}
                          aria-label="Hapus produk"
                          className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Fulfillment Method */}
              <div className="space-y-3 pt-4 border-t border-slate-800">
                <p className="text-xs font-semibold text-slate-300">Metode Penerimaan</p>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    { id: 'pickup', label: 'Ambil di Outlet', Icon: Store },
                    { id: 'delivery', label: 'Antar ke Lokasi', Icon: Truck },
                  ] as const).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setFulfillmentMethod(id);
                        setError(null);
                      }}
                      aria-pressed={fulfillmentMethod === id}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-xs font-semibold transition-colors cursor-pointer ${
                        fulfillmentMethod === id
                          ? 'border-amber-400 bg-amber-500/10 text-amber-300'
                          : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {fulfillmentMethod === 'delivery' && (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="delivery-address"
                      className="mb-1.5 block text-xs font-semibold text-slate-300"
                    >
                      Alamat Pengantaran
                    </label>
                    <textarea
                      id="delivery-address"
                      value={deliveryAddress}
                      onChange={(event) => {
                        setDeliveryAddress(event.target.value);
                        setDeliveryAddressLookupError(null);
                        setDeliveryStreetNotice(null);
                      }}
                      disabled={lookingUpDeliveryAddress}
                      maxLength={500}
                      rows={3}
                      placeholder={
                        lookingUpDeliveryAddress
                          ? 'Mencari alamat dari titik peta...'
                          : 'Alamat otomatis dari peta; tambahkan nomor rumah atau patokan bila perlu'
                      }
                      className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none disabled:cursor-wait disabled:opacity-70"
                    />
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                      Alamat diambil otomatis dari OpenStreetMap setelah pin tujuan dipilih.
                      Periksa kembali dan tambahkan detail rumah jika diperlukan.
                    </p>
                    {deliveryAddressLookupError && (
                      <p className="mt-1.5 text-xs text-rose-300" role="status">
                        {deliveryAddressLookupError} Anda tetap dapat mengisi alamat secara manual.
                      </p>
                    )}
                    {deliveryStreetNotice && (
                      <p className="mt-1.5 text-xs text-amber-300" role="status">
                        {deliveryStreetNotice}
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl border border-amber-400/20 bg-amber-500/5 p-3">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-slate-300">Jarak dari batas zona</span>
                      <span className="font-mono font-semibold text-amber-300">
                        {deliveryDistanceFromZoneKm === null
                          ? 'Tandai lokasi di peta'
                          : `${deliveryDistanceFromZoneKm.toFixed(1)} km`}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                      {deliveryIsWithinZone
                        ? 'Tujuan berada di dalam zona layanan: ongkir gratis.'
                        : deliveryPoint
                          ? `Tujuan di luar zona: ${formatRupiah(DELIVERY_OUTSIDE_BASE_FEE)} + ${formatRupiah(DELIVERY_OUTSIDE_FEE_PER_KM)} per km (dibulatkan ke atas).`
                          : `Gratis di dalam zona. Di luar zona: ${formatRupiah(DELIVERY_OUTSIDE_BASE_FEE)} + ${formatRupiah(DELIVERY_OUTSIDE_FEE_PER_KM)} per km (dibulatkan ke atas).`}
                      {' '}Jarak dihitung garis lurus dari batas zona terdekat.
                    </p>
                  </div>
                </div>
              )}

              {/* Rental Period */}
              <div className="space-y-3 pt-4 border-t border-slate-800">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <Calendar className="w-4 h-4 text-amber-400" />
                  <span>Tanggal Sewa & Pengembalian</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Tanggal Mulai</label>
                    <input
                      type="date"
                      value={startDate}
                      min={getTodayDateString(0)}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Batas Kembali</label>
                    <input
                      type="date"
                      value={dueDate}
                      min={startDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
                <p className="text-xs text-slate-400">
                  Durasi sewa terhitung:{' '}
                  <span className="font-mono font-semibold text-amber-300 tabular-nums">
                    {days} hari
                  </span>
                </p>
                <div
                  aria-live="polite"
                  className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/70 p-3"
                >
                  <p className="text-[11px] font-semibold text-slate-300">
                    Ketersediaan pada tanggal pilihan
                  </p>
                  {availabilityLoading ? (
                    <p className="text-xs text-slate-400">Memeriksa stok berdasarkan tanggal...</p>
                  ) : availabilityError ? (
                    <p role="alert" className="text-xs text-rose-300">
                      {availabilityError}
                    </p>
                  ) : invalidDates ? (
                    <p className="text-xs text-rose-300">
                      Pilih tanggal selesai yang sama dengan atau setelah tanggal mulai.
                    </p>
                  ) : (
                    items.map((item) => {
                      const productAvailability = availability[item.product.product_id];
                      return (
                        <p
                          key={item.product.product_id}
                          className={`text-xs ${
                            productAvailability &&
                            productAvailability.stock_available >= item.quantity
                              ? 'text-emerald-300'
                              : 'text-amber-200'
                          }`}
                        >
                          {item.product.product_name}:{' '}
                          {productAvailability
                            ? `${productAvailability.stock_available} unit tersedia di outlet pilihan`
                            : 'Belum dapat diperiksa'}
                          {productAvailability &&
                            productAvailability.stock_available < item.quantity &&
                            ` — jumlah di keranjang ${item.quantity}`}
                        </p>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Outlet Selector */}
              <div className="space-y-2 pt-4 border-t border-slate-800">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  {fulfillmentMethod === 'delivery' ? (
                    <Truck className="w-4 h-4 text-amber-400" />
                  ) : (
                    <MapPin className="w-4 h-4 text-amber-400" />
                  )}
                  <span>
                    {fulfillmentMethod === 'delivery'
                      ? 'Outlet Pengiriman Terdekat'
                      : 'Lokasi Pengambilan Outlet'}
                  </span>
                </label>
                {fulfillmentMethod === 'delivery' ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5">
                    <p className="text-sm text-white">
                      {nearestDeliveryLocation?.location_name || 'Pilih pin lokasi pengantaran di peta'}
                    </p>
                    {nearestDeliveryLocation && (
                      <p className="mt-1 text-xs text-slate-400">
                        {nearestDeliveryLocation.address}
                      </p>
                    )}
                  </div>
                ) : (
                  <select
                    value={locationId}
                    onChange={(e) => setLocationId(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                  >
                    {locations.map((loc) => (
                      <option key={loc.location_id} value={loc.location_id}>
                        {loc.location_name} — {loc.address.split(',')[0]}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Payment Method */}
              <div className="space-y-2 pt-4 border-t border-slate-800">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <Wallet className="w-4 h-4 text-amber-400" />
                  <span>Metode Pembayaran</span>
                </div>
                <div className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2.5">
                  <p className="text-sm font-semibold text-amber-300">{paymentMethod}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Pembayaran dilakukan secara tunai saat pesanan diterima atau diambil.
                  </p>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                  {error}
                </div>
              )}
              </div>

              <section className="flex min-h-[420px] min-w-0 flex-col gap-3 border-t border-slate-800 p-4 sm:p-5 lg:min-h-0 lg:border-l lg:border-t-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      {fulfillmentMethod === 'delivery'
                        ? 'Tandai Lokasi Pengantaran'
                        : 'Pilih Outlet di Peta'}
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      {fulfillmentMethod === 'delivery'
                        ? 'Klik peta untuk menandai tujuan; alamat lengkap akan dicari otomatis.'
                        : 'Klik marker outlet untuk memilih lokasi pengambilan.'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {fulfillmentMethod === 'delivery' && (
                      <button
                        type="button"
                        onClick={handleUseCurrentLocation}
                        disabled={locating}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-[11px] font-semibold text-amber-300 transition-colors hover:border-amber-400 disabled:cursor-wait disabled:opacity-60"
                      >
                        <LocateFixed className={`h-3.5 w-3.5 ${locating ? 'animate-pulse' : ''}`} />
                        {locating ? 'Mencari...' : 'Gunakan Lokasi Saya'}
                      </button>
                    )}
                    {fulfillmentMethod === 'pickup' && selectedLocation && (
                      <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-medium text-emerald-300">
                        Outlet dipilih
                      </span>
                    )}
                  </div>
                </div>
                <div className="min-h-[300px] flex-1 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 lg:min-h-0">
                  {locations.length > 0 ? (
                    <LocationMap
                      locations={locations}
                      selectedLocationId={
                        fulfillmentMethod === 'delivery'
                          ? nearestDeliveryLocation?.location_id
                          : locationId
                      }
                      onSelectLocation={
                        fulfillmentMethod === 'pickup' ? setLocationId : undefined
                      }
                      deliveryRouteOrigin={
                        fulfillmentMethod === 'delivery' ? nearestDeliveryLocation : null
                      }
                      deliveryPoint={
                        fulfillmentMethod === 'delivery' ? deliveryPoint : null
                      }
                      deliveryAddress={
                        fulfillmentMethod === 'delivery' ? deliveryAddress : undefined
                      }
                      deliveryAddressLoading={
                        fulfillmentMethod === 'delivery' && lookingUpDeliveryAddress
                      }
                      deliveryStreetNotice={
                        fulfillmentMethod === 'delivery' ? deliveryStreetNotice : undefined
                      }
                      onPickDeliveryPoint={
                        fulfillmentMethod === 'delivery'
                          ? handleSetDeliveryPoint
                          : undefined
                      }
                    />
                  ) : (
                    <div className="flex h-full min-h-[300px] items-center justify-center px-6 text-center text-sm text-slate-400">
                      Lokasi outlet belum tersedia.
                    </div>
                  )}
                </div>
                {fulfillmentMethod === 'delivery' && deliveryPoint ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                    <p className="text-sm font-semibold text-white">Pin tujuan pengantaran</p>
                    {lookingUpDeliveryAddress ? (
                      <p className="mt-1 text-xs text-amber-300">Mencari alamat lengkap...</p>
                    ) : deliveryAddress ? (
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        {deliveryAddress}
                      </p>
                    ) : deliveryAddressLookupError ? (
                      <p className="mt-1 text-xs text-rose-300">
                        Alamat belum ditemukan. Silakan isi secara manual.
                      </p>
                    ) : null}
                    {deliveryStreetNotice && (
                      <p className="mt-1 text-xs text-amber-300">{deliveryStreetNotice}</p>
                    )}
                    <p className="mt-1 text-xs text-slate-400">
                      {deliveryPoint.latitude.toFixed(5)}, {deliveryPoint.longitude.toFixed(5)}
                    </p>
                  </div>
                ) : fulfillmentMethod === 'pickup' && selectedLocation ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                    <p className="text-sm font-semibold text-white">{selectedLocation.location_name}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                      {selectedLocation.address}
                    </p>
                  </div>
                ) : null}
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && !createdRental && (
          <div className="px-6 py-4 border-t border-slate-800 bg-[#080d1a] space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Subtotal sewa ({days} hari)</span>
                <span className="font-mono tabular-nums">
                  {formatRupiah(totalAmount - deliveryFee)}
                </span>
              </div>
              {fulfillmentMethod === 'delivery' && (
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Biaya pengantaran</span>
                  <span className="font-mono tabular-nums">
                    {deliveryDistanceFromZoneKm === null
                      ? 'Menunggu pin lokasi'
                      : deliveryIsWithinZone
                        ? 'Gratis'
                        : formatRupiah(deliveryFee)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1">
                <span className="text-sm text-slate-300">Total Estimasi</span>
                <span className="font-mono text-lg font-bold text-amber-400 tabular-nums">
                  {formatRupiah(totalAmount)}
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={
                submitting ||
                invalidDates ||
                availabilityBlocking ||
                (fulfillmentMethod === 'delivery' &&
                  (!deliveryAddress.trim() || !deliveryPoint || !nearestDeliveryLocation))
              }
              onClick={handleCheckout}
              className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Memproses Pesanan...'
                : user
                ? 'Konfirmasi Sewa Sekarang'
                : 'Masuk untuk Konfirmasi Sewa'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
