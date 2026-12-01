import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SERVICE_ZONE_GEOJSON,
  calculateDeliveryFee,
  getDistanceToServiceZoneKm,
  isWithinServiceZone,
} from '../../shared/serviceZone.js';

test('administrative service area includes Pangkalpinang outlets', () => {
  assert.equal(isWithinServiceZone(-2.1172872134712026, 106.1054334086125), true);
  assert.equal(isWithinServiceZone(-2.1045, 106.1014), true);
});

test('locations outside Pangkalpinang are charged from the city boundary', () => {
  const outsidePoint = { latitude: -2.12, longitude: 106.3 };
  const distanceFromBoundary = getDistanceToServiceZoneKm(
    outsidePoint.latitude,
    outsidePoint.longitude
  );

  assert.equal(isWithinServiceZone(outsidePoint.latitude, outsidePoint.longitude), false);
  assert.ok(distanceFromBoundary > 0);
  assert.ok(calculateDeliveryFee(distanceFromBoundary, false) > 0);
});

test('service area is a closed GeoJSON polygon', () => {
  assert.equal(SERVICE_ZONE_GEOJSON.type, 'Polygon');
  const ring = SERVICE_ZONE_GEOJSON.coordinates[0];
  assert.deepEqual(ring[0], ring[ring.length - 1]);
});
