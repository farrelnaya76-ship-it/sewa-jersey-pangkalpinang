import { PANGKALPINANG_BOUNDARY } from './pangkalpinangBoundary.js';

export const SERVICE_ZONE_GEOJSON = {
  type: 'Polygon',
  coordinates: [PANGKALPINANG_BOUNDARY],
};

const serviceZoneRing = SERVICE_ZONE_GEOJSON.coordinates[0];
const SERVICE_ZONE_EDGE_TOLERANCE = 1e-10;
const SERVICE_ZONE_EARTH_RADIUS_METERS = 6371008.8;
const serviceZoneReferenceLatitude =
  (serviceZoneRing.slice(0, -1).reduce((sum, [, latitude]) => sum + latitude, 0) /
    (serviceZoneRing.length - 1) *
    Math.PI) /
  180;
const serviceZoneLongitudeScale = Math.cos(serviceZoneReferenceLatitude);

export const DELIVERY_OUTSIDE_BASE_FEE = 10000;
export const DELIVERY_OUTSIDE_FEE_PER_KM = 2000;

export function isWithinServiceZone(latitude, longitude) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;

  let inside = false;
  for (
    let current = 0, previous = serviceZoneRing.length - 1;
    current < serviceZoneRing.length;
    previous = current++
  ) {
    const [currentLongitude, currentLatitude] = serviceZoneRing[current];
    const [previousLongitude, previousLatitude] = serviceZoneRing[previous];
    const crossProduct =
      (longitude - currentLongitude) * (previousLatitude - currentLatitude) -
      (latitude - currentLatitude) * (previousLongitude - currentLongitude);
    const onSegment =
      Math.abs(crossProduct) <= SERVICE_ZONE_EDGE_TOLERANCE &&
      longitude >= Math.min(currentLongitude, previousLongitude) - SERVICE_ZONE_EDGE_TOLERANCE &&
      longitude <= Math.max(currentLongitude, previousLongitude) + SERVICE_ZONE_EDGE_TOLERANCE &&
      latitude >= Math.min(currentLatitude, previousLatitude) - SERVICE_ZONE_EDGE_TOLERANCE &&
      latitude <= Math.max(currentLatitude, previousLatitude) + SERVICE_ZONE_EDGE_TOLERANCE;

    if (onSegment) return true;

    const crossesLatitude =
      (currentLatitude > latitude) !== (previousLatitude > latitude);
    const crossingLongitude =
      ((previousLongitude - currentLongitude) * (latitude - currentLatitude)) /
        (previousLatitude - currentLatitude) +
      currentLongitude;
    if (crossesLatitude && longitude < crossingLongitude) inside = !inside;
  }

  return inside;
}

function projectToServiceZoneMeters(latitude, longitude) {
  const radians = Math.PI / 180;
  return {
    x:
      longitude *
      radians *
      SERVICE_ZONE_EARTH_RADIUS_METERS *
      serviceZoneLongitudeScale,
    y: latitude * radians * SERVICE_ZONE_EARTH_RADIUS_METERS,
  };
}

function getDistanceToSegmentMeters(point, start, end) {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const segmentLengthSquared = deltaX ** 2 + deltaY ** 2;
  const projection =
    segmentLengthSquared === 0
      ? 0
      : Math.max(
          0,
          Math.min(
            1,
            ((point.x - start.x) * deltaX + (point.y - start.y) * deltaY) /
              segmentLengthSquared
          )
        );
  const nearestX = start.x + projection * deltaX;
  const nearestY = start.y + projection * deltaY;
  return Math.hypot(point.x - nearestX, point.y - nearestY);
}

export function getDistanceToServiceZoneKm(latitude, longitude) {
  const point = projectToServiceZoneMeters(latitude, longitude);
  let minimumDistanceMeters = Number.POSITIVE_INFINITY;
  for (let index = 0; index < serviceZoneRing.length - 1; index += 1) {
    const [startLongitude, startLatitude] = serviceZoneRing[index];
    const [endLongitude, endLatitude] = serviceZoneRing[index + 1];
    const start = projectToServiceZoneMeters(startLatitude, startLongitude);
    const end = projectToServiceZoneMeters(endLatitude, endLongitude);
    minimumDistanceMeters = Math.min(
      minimumDistanceMeters,
      getDistanceToSegmentMeters(point, start, end)
    );
  }

  return minimumDistanceMeters / 1000;
}

export function calculateDeliveryFee(distanceFromZoneKm, isInServiceZone) {
  if (isInServiceZone) return 0;
  return (
    DELIVERY_OUTSIDE_BASE_FEE +
    Math.ceil(distanceFromZoneKm) * DELIVERY_OUTSIDE_FEE_PER_KM
  );
}
