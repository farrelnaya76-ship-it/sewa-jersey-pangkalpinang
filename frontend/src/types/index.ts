export type UserRole = 'admin' | 'customer';
export type ProductType = 'jersey' | 'ball';
export type ProductStatus = 'active' | 'inactive';
export type RentalStatus = 'pending' | 'confirmed' | 'rented' | 'completed' | 'cancelled';
export type PaymentStatus = 'pending' | 'paid' | 'failed';
export type ReturnStatus = 'good' | 'damaged' | 'lost';
export type PaymentMethod = 'Tunai di Toko';

export interface User {
  user_id: number;
  full_name: string;
  phone_number: string;
  email: string;
  role: UserRole;
  created_at?: string;
}

export interface Product {
  product_id: number;
  product_name: string;
  product_type: ProductType;
  description: string;
  rental_price: number;
  status: ProductStatus;
  created_at?: string;
  team_name: string | null;
  size: string | null;
  color: string | null;
  ball_size: string | null;
  brand: string | null;
  stock_total: number;
  stock_available: number;
  location_stocks?: LocationStock[];
}

export interface LocationStock {
  location_id: number;
  location_name: string;
  stock_total: number;
  stock_available: number;
}

export interface RentalLocation {
  location_id: number;
  location_name: string;
  address: string;
  longitude: number;
  latitude: number;
  phone_number: string;
  created_at?: string;
}

export interface RentalItem {
  rental_item_id: number;
  rental_id: number;
  product_id: number;
  quantity: number;
  price_per_item: number;
  subtotal: number;
  product_name: string;
  product_type: ProductType;
  team_name: string | null;
  size: string | null;
  color: string | null;
  ball_size: string | null;
  brand: string | null;
}

export interface PaymentRecord {
  payment_id: number;
  payment_date: string;
  amount: number;
  payment_method: string;
  payment_status: PaymentStatus;
}

export interface ReturnRecord {
  return_id: number;
  return_date: string;
  condition_notes: string;
  late_fee: number;
  return_status: ReturnStatus;
}

export interface Rental {
  rental_id: number;
  user_id: number;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  location_id: number;
  location_name: string;
  location_address: string;
  fulfillment_method: 'pickup' | 'delivery';
  delivery_address: string | null;
  delivery_latitude: number | null;
  delivery_longitude: number | null;
  delivery_fee: number;
  rental_date: string;
  start_date: string;
  due_date: string;
  rental_status: RentalStatus;
  total_amount: number;
  payment: PaymentRecord | null;
  return_record: ReturnRecord | null;
  items: RentalItem[];
}

export interface CartItem {
  product: Product;
  quantity: number;
}
