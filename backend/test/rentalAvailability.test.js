import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getAvailableQuantity,
  getReservedQuantityForPeriod,
  isValidRentalDateRange,
} from '../utils/rentalAvailability.js';

test('counts only active rentals that overlap the requested dates', () => {
  const rentals = [
    {
      rental_id: 1,
      rental_status: 'pending',
      start_date: '2026-11-25',
      due_date: '2026-11-26',
    },
    {
      rental_id: 2,
      rental_status: 'cancelled',
      start_date: '2026-11-25',
      due_date: '2026-11-26',
    },
    {
      rental_id: 3,
      rental_status: 'completed',
      start_date: '2026-11-27',
      due_date: '2026-11-28',
    },
  ];
  const rentalItems = [
    { rental_id: 1, product_id: 4, quantity: 3 },
    { rental_id: 2, product_id: 4, quantity: 5 },
    { rental_id: 3, product_id: 4, quantity: 7 },
    { rental_id: 1, product_id: 5, quantity: 9 },
  ];

  assert.equal(
    getReservedQuantityForPeriod(rentals, rentalItems, 4, '2026-11-26', '2026-11-27'),
    3
  );
  assert.equal(
    getReservedQuantityForPeriod(rentals, rentalItems, 4, '2026-11-27', '2026-11-28'),
    0
  );
});

test('validates real calendar dates and rental date order', () => {
  assert.equal(isValidRentalDateRange('2026-02-28', '2026-03-01'), true);
  assert.equal(isValidRentalDateRange('2026-02-30', '2026-03-01'), false);
  assert.equal(isValidRentalDateRange('2026-03-02', '2026-03-01'), false);
});

test('available quantity cannot fall below zero', () => {
  assert.equal(getAvailableQuantity(4, 6), 0);
  assert.equal(getAvailableQuantity(10, 3), 7);
});

test('location-specific reservations do not reduce stock at other outlets', () => {
  const rentals = [
    {
      rental_id: 1,
      location_id: 1,
      rental_status: 'pending',
      start_date: '2026-12-10',
      due_date: '2026-12-12',
    },
    {
      rental_id: 2,
      location_id: 2,
      rental_status: 'confirmed',
      start_date: '2026-12-10',
      due_date: '2026-12-12',
    },
  ];
  const rentalItems = [
    { rental_id: 1, product_id: 3, quantity: 4 },
    { rental_id: 2, product_id: 3, quantity: 6 },
  ];

  assert.equal(
    getReservedQuantityForPeriod(rentals, rentalItems, 3, '2026-12-10', '2026-12-12', 1),
    4
  );
  assert.equal(
    getReservedQuantityForPeriod(rentals, rentalItems, 3, '2026-12-10', '2026-12-12', 2),
    6
  );
  assert.equal(
    getReservedQuantityForPeriod(rentals, rentalItems, 3, '2026-12-10', '2026-12-12'),
    10
  );
});
