export type PaymentStatus = "unpaid" | "submitted" | "verified" | "rejected" | "balance_due" | "refunded";
export type FulfillmentStatus =
  | "pending"
  | "preparing"
  | "ready_for_pickup"
  | "shipped"
  | "completed"
  | "cancelled";
export type DeliveryMethod = "pickup" | "shipping";

export type Category = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  is_active: boolean;
};

export type Variant = {
  id: string;
  product_id: string;
  options: Record<string, string>;
  name: string;
  sku: string | null;
  price: number;
  stock: number | null;
  max_per_order: number;
  is_active: boolean;
  sort_order: number;
  updated_at?: string;
  weight_grams?: number | null;
};

export type ProductImage = {
  id: string;
  product_id: string;
  path: string;
  alt: string | null;
  sort_order: number;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category_id: string | null;
  is_active: boolean;
  is_featured: boolean;
  is_preorder: boolean;
  preorder_note: string | null;
  preorder_ships_on: string | null;
  option_names: string[];
  sort_order: number;
  created_at: string;
  product_variants: Variant[];
  product_images: ProductImage[];
  categories?: Pick<Category, "id" | "name" | "slug"> | null;
};

export type StoreSettings = {
  store_name: string;
  tagline: string | null;
  announcement: string | null;
  accepting_orders: boolean;
  gcash_name: string | null;
  gcash_number: string | null;
  gcash_qr_path: string | null;
  pickup_enabled: boolean;
  pickup_details: string | null;
  shipping_enabled: boolean;
  shipping_details: string | null;
  instagram_handle: string | null;
  contact_email: string | null;
  auto_shipping_fee?: boolean;
  packaging_grams?: number;
  default_item_grams?: number;
};

export type OrderItem = {
  id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  variant_name: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
  is_preorder: boolean;
};

export type PaymentSubmission = {
  id: string;
  order_id: string;
  reference_number: string;
  amount: number;
  receipt_path: string;
  status: "pending" | "approved" | "rejected";
  reject_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export type OrderEvent = {
  id: number;
  kind: string;
  message: string;
  visible_to_customer: boolean;
  created_at: string;
};

export type Order = {
  id: string;
  order_number: string;
  access_token: string;
  customer_id: string | null;
  first_name: string;
  last_name: string;
  nickname: string | null;
  email: string;
  phone: string;
  instagram: string | null;
  delivery_method: DeliveryMethod;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  province: string | null;
  postal_code: string | null;
  special_instructions: string | null;
  subtotal: number;
  shipping_fee: number | null;
  total: number;
  amount_paid: number;
  is_preorder: boolean;
  payment_status: PaymentStatus;
  fulfillment_status: FulfillmentStatus;
  tracking_number: string | null;
  cancel_reason: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  last_activity_at: string;
  sleeping_at: string | null;
  parcel_grams?: number | null;
};

export type Profile = {
  id: string;
  role: "customer" | "admin";
  username?: string | null;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  nickname: string | null;
  instagram: string | null;
  phone: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  province: string | null;
  postal_code: string | null;
  created_at: string;
};

export type ShippingZone = "metro_manila" | "luzon" | "visayas" | "mindanao" | "island";

export const ZONES: { key: ShippingZone; label: string }[] = [
  { key: "metro_manila", label: "Metro Manila" },
  { key: "luzon", label: "Luzon" },
  { key: "visayas", label: "Visayas" },
  { key: "mindanao", label: "Mindanao" },
  { key: "island", label: "Island" },
];
