import type {
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductStatus,
  ProductType,
  Rental,
  RentalLocation,
  RentalStatus,
  ReturnStatus,
  User,
} from '../types';

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `Permintaan gagal (${response.status}).`);
  }

  return data as T;
}

export const api = {
  // Auth
  register(payload: {
    full_name: string;
    phone_number: string;
    email: string;
    password: string;
  }) {
    return request<{ message: string; user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<{ message: string; user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Catalog & Locations
  getProducts() {
    return request<{ products: Product[] }>('/products');
  },

  checkProductAvailability(payload: {
    start_date: string;
    due_date: string;
    location_id: number;
    items: Array<{ product_id: number; quantity: number }>;
  }) {
    return request<{
      availability: Array<{
        product_id: number;
        stock_available: number;
        requested_quantity: number;
        can_rent: boolean;
      }>;
    }>('/products/availability', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getLocations() {
    return request<{ locations: RentalLocation[] }>('/locations');
  },

  // Customer Rentals & Payments
  createRental(payload: {
    location_id: number;
    start_date: string;
    due_date: string;
    payment_method: PaymentMethod;
    fulfillment_method: 'pickup' | 'delivery';
    delivery_address: string | null;
    delivery_latitude: number | null;
    delivery_longitude: number | null;
    items: Array<{ product_id: number; quantity: number }>;
  }) {
    return request<{ message: string; rental: Rental }>('/rentals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getUserRentals(userId: number) {
    return request<{ rentals: Rental[] }>(`/rentals/user/${userId}`);
  },

  payRental(rentalId: number) {
    return request<{ message: string; rental: Rental }>(`/payments/${rentalId}/pay`, {
      method: 'PATCH',
    });
  },

  cancelRental(rentalId: number) {
    return request<{ message: string; rental: Rental }>(`/rentals/${rentalId}/cancel`, {
      method: 'PATCH',
    });
  },

  // Admin Management
  getAdminRentals() {
    return request<{ rentals: Rental[] }>('/admin/rentals');
  },

  updateAdminRentalStatus(
    rentalId: number,
    payload: { rental_status?: RentalStatus; payment_status?: PaymentStatus }
  ) {
    return request<{ message: string; rental: Rental }>(`/admin/rentals/${rentalId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  processAdminReturn(payload: {
    rental_id: number;
    condition_notes: string;
    late_fee: number;
    return_status: ReturnStatus;
  }) {
    return request<{ message: string; rental: Rental }>('/admin/returns', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAdminInventory() {
    return request<{ inventory: Product[] }>('/admin/inventory');
  },

  createAdminProduct(payload: {
    product_name: string;
    product_type: ProductType;
    description: string;
    rental_price: number;
    status: ProductStatus;
    team_name?: string;
    size?: string;
    color?: string;
    ball_size?: string;
    brand?: string;
    stock_total: number;
    stock_available: number;
  }) {
    return request<{ message: string; product: Product }>('/admin/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateAdminProduct(
    productId: number,
    payload: {
      rental_price?: number;
      status?: ProductStatus;
      stock_total?: number;
      stock_available?: number;
    }
  ) {
    return request<{ message: string }>(`/admin/products/${productId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};
