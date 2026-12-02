const RESERVING_STATUSES = new Set(['pending', 'confirmed', 'rented']);

export function isValidRentalDateRange(startDate, dueDate) {
  const isValidDate = (value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsedDate = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(parsedDate.getTime()) &&
      parsedDate.toISOString().slice(0, 10) === value
    );
  };

  return isValidDate(startDate) && isValidDate(dueDate) && startDate <= dueDate;
}

export function getReservedQuantityForPeriod(
  rentals,
  rentalItems,
  productId,
  startDate,
  dueDate,
  locationId
) {
  const overlappingRentalIds = new Set(
    rentals
      .filter(
        (rental) =>
          RESERVING_STATUSES.has(rental.rental_status) &&
          (locationId === undefined || rental.location_id === locationId) &&
          rental.start_date <= dueDate &&
          rental.due_date >= startDate
      )
      .map((rental) => rental.rental_id)
  );

  return rentalItems
    .filter(
      (item) =>
        item.product_id === productId && overlappingRentalIds.has(item.rental_id)
    )
    .reduce((total, item) => total + Number(item.quantity), 0);
}

export function getAvailableQuantity(capacity, reservedQuantity) {
  return Math.max(0, Number(capacity) - reservedQuantity);
}
