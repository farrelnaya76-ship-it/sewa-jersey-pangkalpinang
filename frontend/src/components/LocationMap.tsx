import { divIcon, geoJSON } from 'leaflet';
import { CircleMarker, GeoJSON, MapContainer, Marker, Popup, TileLayer, useMapEvents } from 'react-leaflet';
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
  deliveryPoint?: { latitude: number; longitude: number } | null;
  onPickDeliveryPoint?: (point: { latitude: number; longitude: number }) => void;
}

const SERVICE_ZONE = SERVICE_ZONE_GEOJSON as GeoJsonObject;
const SERVICE_ZONE_BOUNDS = geoJSON(SERVICE_ZONE).getBounds();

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
  deliveryPoint,
  onPickDeliveryPoint,
}: LocationMapProps) {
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
          >
            <Popup>
              <strong>Lokasi Pengantaran</strong>
              <br />
              {deliveryPoint.latitude.toFixed(5)}, {deliveryPoint.longitude.toFixed(5)}
            </Popup>
          </CircleMarker>
        )}
      </MapContainer>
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
        <span className="border-l border-cyan-100/20 pl-3 font-mono text-cyan-200/80">
          OpenStreetMap · SRID 4326
        </span>
      </div>
    </div>
  );
}
