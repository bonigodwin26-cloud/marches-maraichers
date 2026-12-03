export interface Product {
  id: number;
  name: string;
  category?: string | null;
  unit?: string | null;
  published_observations_count?: number;
  image_url?: string | null;
}

export interface Market {
  id: number;
  name: string;
  commune?: string | null;
  department?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  opening_hours?: string | null;
  contact_phone?: string | null;
  published_observations_count?: number;
  image_url?: string | null;
}

export interface PriceObservation {
  id: number;
  price_xof: number;
  unit_snapshot: string;
  quality?: string | null;
  available_quantity?: number | null;
  observed_at?: string | null;
  product: Product | null;
  market: Market | null;
}

export interface PageResult<T> {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

export interface HomeData {
  published_count: number;
  market_count: number;
  product_count: number;
  demo_mode: boolean;
  latest_prices: PriceObservation[];
}

export interface ContactRequest {
  id: number;
  status: 'pending' | 'approved' | 'rejected' | string;
  created_at?: string | null;
  product?: string | null;
  market?: string | null;
  requested_volume?: string | null;
  producer?: { name: string; phone: string } | null;
  transaction_declared_at?: string | null;
  transaction_happened?: boolean | null;
}

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  is_admin?: boolean;
  is_collector?: boolean;
  avatar_url?: string | null;
  created_at?: string | null;
}

export interface CatalogItem {
  id: number;
  name: string;
  subtitle?: string | null;
  detail?: string | null;
  is_active: boolean;
  image_url?: string | null;
}

export interface AdminCatalog {
  markets: CatalogItem[];
  producers: CatalogItem[];
  products: CatalogItem[];
}

export interface AdminCollector {
  id: number;
  name: string;
  email: string;
  is_collector: boolean;
}

export interface AdminPendingRequest {
  id: number;
  created_at?: string | null;
  buyer?: string | null;
  organization?: string | null;
  phone: string;
  product?: string | null;
  market?: string | null;
  market_id?: number | null;
  requested_volume?: string | null;
  message?: string | null;
}

export interface AdminPendingPrice {
  id: number;
  product?: string | null;
  market?: string | null;
  producer?: string | null;
  price_xof: number;
  unit_snapshot: string;
  available_quantity?: number | null;
  quality?: string | null;
  observed_at?: string | null;
  collector?: string | null;
}

export interface AdminDashboard {
  pending_request_count: number;
  pending_price_count: number;
  transaction_count: number;
  pending_requests: AdminPendingRequest[];
  pending_prices: AdminPendingPrice[];
}

export interface AdminProducer {
  id: number;
  name: string;
  phone: string;
  market_id?: number | null;
  market?: string | null;
  commune?: string | null;
}

export interface AdminOptions {
  products: Product[];
  markets: Market[];
  producers: AdminProducer[];
}

export function formatPrice(value: number): string {
  return new Intl.NumberFormat('fr-FR').format(value) + ' F CFA';
}

export function formatQuantity(value: number | null | undefined, unit: string): string | null {
  if (value === null || value === undefined || !(value > 0)) return null;
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(value) + ' ' + unit;
}

export function formatDate(value?: string | null): string {
  if (!value) return 'Date non précisée';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}