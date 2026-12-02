import { useEffect, useState } from 'react';
import { divIcon, geoJSON, latLngBounds } from 'leaflet';
import {
  CircleMarker,
  GeoJSON,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import type { GeoJsonObject } from 'geojson';
import type { RentalLocation } from '../types';
import { SERVICE_ZONE_GEOJSON } from '../../../shared/serviceZone.js';
import 'leaflet/dist/leaflet.css';

function createOutletIcon(selected: boolean) {
  return divIcon({
    className: 'outlet-marker-icon',
    html: `<span class="outlet-map-marker${selected ? ' outlet-map-marker--selected' : ''}" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 10h18l-1.5-6h-15L3 10Z" />
        <path d="M5 10v10h14V10M9 20v-6h6v6" />
        <path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
      </svg>
    </span>`,
    iconSize: selected ? [44, 44] : [38, 38],
    iconAnchor: selected ? [22, 22] : [19, 19],
    popupAnchor: [0, selected ? -24 : -21],
  });
}

interface LocationMapProps {
  locations: RentalLocation[];
  selectedLocationId?: number;
  onSelectLocation?: (locationId: number) => void;
  deliveryRouteOrigin?: RentalLocation | null;
  deliveryPoint?: { latitude: number; longitude: number } | null;
  deliveryAddress?: string;
  deliveryAddressLoading?: boolean;
  deliveryStreetNotice?: string | null;
  onPickDeliveryPoint?: (point: { latitude: number; longitude: number }) => void;
}

interface RouteResponse {
  code?: unknown;
  routes?: Array<{
    distance?: unknown;
    duration?: unknown;
    geometry?: { coordinates?: unknown };
  }>;
}

interface DeliveryRoute {
  positions: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
}

const SERVICE_ZONE = SERVICE_ZONE_GEOJSON as GeoJsonObject;
const SERVICE_ZONE_BOUNDS = geoJSON(SERVICE_ZONE).getBounds();

function FitRouteBounds({ positions }: { positions: [number, number][] }) {
  const map = useMap();

  useEffect(() => {
    if (positions.length > 1) {
      map.fitBounds(latLngBounds(positions), { padding: [48, 48], maxZoom: 15 });
    }
  }, [map, positions]);

  return null;
}

function MapClickHandler({
  onPickDeliveryPoint,
}: {
  onPickDeliveryPoint?: LocationMapProps['onPickDeliveryPoint'];
}) {
  useMapEvents({
    click(event) {
      onPickDeliveryPoint?.({
        latitude: event.latlng.lat,
        longitude: event.latlng.lng,
      });
    },
  });
  return null;
}

export function LocationMap({
  locations,
  selectedLocationId,
  onSelectLocation,
  deliveryRouteOrigin,
  deliveryPoint,
  deliveryAddress,
  deliveryAddressLoading = false,
  deliveryStreetNotice,
  onPickDeliveryPoint,
}: LocationMapProps) {
  const [deliveryRoute, setDeliveryRoute] = useState<DeliveryRoute | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const mappedLocations = locations
    .map((location) => ({
      ...location,
      latitude: Number(location.latitude),
      longitude: Number(location.longitude),
    }))
    .filter(
      (location) =>
        Number.isFinite(location.latitude) &&
        Number.isFinite(location.longitude) &&
        location.latitude >= -90 &&
        location.latitude <= 90 &&
        location.longitude >= -180 &&
        location.longitude <= 180
    );

  const originLatitude = Number(deliveryRouteOrigin?.latitude);
  const originLongitude = Number(deliveryRouteOrigin?.longitude);
  const hasRouteOrigin =
    Number.isFinite(originLatitude) &&
    Number.isFinite(originLongitude) &&
    originLatitude >= -90 &&
    originLatitude <= 90 &&
    originLongitude >= -180 &&
    originLongitude <= 180;

  useEffect(() => {
    if (!deliveryPoint || !deliveryRouteOrigin || !hasRouteOrigin) {
      setDeliveryRoute(null);
      setRouteError(null);
      setRouteLoading(false);
      return;
    }

    const controller = new AbortController();
    setDeliveryRoute(null);
    setRouteError(null);
    setRouteLoading(true);

    const timeout = window.setTimeout(async () => {
      try {
        const url =
          `https://router.project-osrm.org/route/v1/driving/` +
          `${originLongitude},${originLatitude};${deliveryPoint.longitude},${deliveryPoint.latitude}` +
          '?overview=full&geometries=geojson&steps=false';
        const response = await fetch(url, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Layanan rute merespons dengan status ${response.status}.`);
        }

        const result = (await response.json()) as RouteResponse;
        const route = result.routes?.[0];
        const coordinates = route?.geometry?.coordinates;
        if (
          result.code !== 'Ok' ||
          !Array.isArray(coordinates) ||
          typeof route?.distance !== 'number' ||
          typeof route.duration !== 'number'
        ) {
          throw new Error('Rute jalan tidak tersedia untuk lokasi yang dipilih.');
        }

        const roadPositions = coordinates.flatMap((coordinate): [number, number][] => {
          if (
            !Array.isArray(coordinate) ||
            typeof coordinate[0] !== 'number' ||
            typeof coordinate[1] !== 'number' ||
            !Number.isFinite(coordinate[0]) ||
            !Number.isFinite(coordinate[1])
          ) {
            return [];
          }
          return [[coordinate[1], coordinate[0]]];
        });
        if (roadPositions.length < 2) {
          throw new Error('Data jalur rute tidak valid.');
        }

        setDeliveryRoute({
          positions: [
            [originLatitude, originLongitude],
            ...roadPositions,
            [deliveryPoint.latitude, deliveryPoint.longitude],
          ],
          distanceMeters: route.distance,
          durationSeconds: route.duration,
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        setRouteError(
          error instanceof Error ? error.message : 'Rute pengantaran tidak dapat dimuat.'
        );
      } finally {
        if (!controller.signal.aborted) setRouteLoading(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [
    deliveryPoint?.latitude,
    deliveryPoint?.longitude,
    deliveryRouteOrigin?.location_id,
    hasRouteOrigin,
    originLatitude,
    originLongitude,
  ]);

  if (!mappedLocations.length) {
    return (
      <div className="flex min-h-[420px] items-center justify-center p-6 text-sm text-slate-400">
        Koordinat outlet belum tersedia untuk ditampilkan di peta.
      </div>
    );
  }

  return (
    <div className="futuristic-map-frame relative h-full min-h-[420px] w-full overflow-hidden">
      <MapContainer
        center={SERVICE_ZONE_BOUNDS.getCenter()}
        zoom={13}
        bounds={SERVICE_ZONE_BOUNDS}
        boundsOptions={{ padding: [36, 36], maxZoom: 13 }}
        className="h-full min-h-[420px] w-full"
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapClickHandler onPickDeliveryPoint={onPickDeliveryPoint} />
        <GeoJSON
          data={SERVICE_ZONE}
          style={{
            color: '#34d399',
            weight: 1.5,
            dashArray: '7 7',
            fillColor: '#10b981',
            fillOpacity: 0.08,
          }}
        />
        {deliveryRoute && (
          <>
            <Polyline
              positions={deliveryRoute.positions}
              pathOptions={{ color: '#082f49', weight: 9, opacity: 0.9 }}
              interactive={false}
            />
            <Polyline
              positions={deliveryRoute.positions}
              pathOptions={{ color: '#38bdf8', weight: 5, opacity: 0.95 }}
              interactive={false}
            />
            <FitRouteBounds positions={deliveryRoute.positions} />
          </>
        )}
        {mappedLocations.map((location) => {
          const selected = location.location_id === selectedLocationId;
          return (
            <Marker
              key={location.location_id}
              position={[location.latitude, location.longitude]}
              icon={createOutletIcon(selected)}
              title={`Outlet ${location.location_name}`}
              alt={`Lokasi outlet ${location.location_name}`}
              riseOnHover
              eventHandlers={{
                click: () => onSelectLocation?.(location.location_id),
              }}
              bubblingMouseEvents={false}
            >
              <Popup>
                <strong>{location.location_name}</strong>
                <br />
                {location.address}
                <br />
                {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
              </Popup>
            </Marker>
          );
        })}
        {deliveryPoint && (
          <CircleMarker
            center={[deliveryPoint.latitude, deliveryPoint.longitude]}
            radius={11}
            pathOptions={{
              className: 'delivery-map-marker',
              color: '#a7f3d0',
              weight: 3,
              fillColor: '#06b6d4',
              fillOpacity: 1,
            }}
            bubblingMouseEvents={false}
          >
            <Popup>
              <strong>Lokasi Pengantaran</strong>
              <br />
              {deliveryAddressLoading ? (
                'Mencari alamat...'
              ) : deliveryAddress ? (
                <span>{deliveryAddress}</span>
              ) : (
                'Alamat belum tersedia'
              )}
              {deliveryStreetNotice && (
                <>
                  <br />
                  <span>{deliveryStreetNotice}</span>
                </>
              )}
              <br />
              {deliveryPoint.latitude.toFixed(5)}, {deliveryPoint.longitude.toFixed(5)}
            </Popup>
          </CircleMarker>
        )}
      </MapContainer>
      {deliveryPoint && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute right-3 top-3 z-[1000] max-w-[min(19rem,calc(100%-24px))] rounded-xl border border-sky-300/30 bg-slate-950/90 px-3 py-2.5 text-xs text-slate-100 shadow-xl backdrop-blur"
        >
          <p className="font-semibold text-sky-200">Rute Pengantaran</p>
          <p className="mt-1 text-slate-300">
            {deliveryRouteOrigin?.location_name || 'Outlet'} → Pin tujuan
          </p>
          {routeLoading ? (
            <p className="mt-1 text-amber-300">Mencari rute jalan...</p>
          ) : deliveryRoute ? (
            <p className="mt-1 font-mono text-white">
              {(deliveryRoute.distanceMeters / 1000).toFixed(1)} km · ±
              {Math.max(1, Math.round(deliveryRoute.durationSeconds / 60))} menit
            </p>
          ) : routeError ? (
            <p className="mt-1 text-rose-300">{routeError}</p>
          ) : null}
        </div>
      )}
      <div className="map-hud-legend pointer-events-none absolute bottom-3 left-3 z-[1000] flex max-w-[calc(100%-24px)] flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl px-3 py-2.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-200 sm:text-[10px]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_8px_#67e8f9]" />
          Outlet
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-emerald-300 shadow-[0_0_8px_#34d399]" />
          Zona Layanan
        </span>
        {deliveryPoint && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_8px_#6ee7b7]" />
            Titik antar
          </span>
        )}
        {deliveryRoute && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3 rounded bg-sky-300 shadow-[0_0_8px_#38bdf8]" />
            Rute
          </span>
        )}
        <span className="border-l border-cyan-100/20 pl-3 font-mono text-cyan-200/80">
          OpenStreetMap · SRID 4326
        </span>
      </div>
    </div>
  );
}
