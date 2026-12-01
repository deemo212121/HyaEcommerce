import { z } from "zod";

const trimmed = (max: number) => z.string().trim().max(max);

export const contactSchema = z.object({
  first_name: trimmed(80).min(1, "First name is required"),
  last_name: trimmed(80).min(1, "Last name is required"),
  nickname: trimmed(60).min(1, "Nickname is required"),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: trimmed(20).regex(/^(\+?63|0)9\d{9}$/, "Use a PH mobile number, e.g. 09171234567"),
  instagram: trimmed(60)
    .transform((v) => v.replace(/^@/, ""))
    .refine((v) => /^[\w.]{1,30}$/.test(v), "Enter your Instagram username"),
});

export const deliverySchema = z.discriminatedUnion("method", [
  z.object({
    method: z.literal("pickup"),
    special_instructions: trimmed(500).optional(),
  }),
  z.object({
    method: z.literal("shipping"),
    address_line1: trimmed(200).min(3, "Street address is required"),
    address_line2: trimmed(200).optional(),
    city: trimmed(80).min(2, "City is required"),
    province: trimmed(80).min(2, "Province is required"),
    postal_code: trimmed(10).regex(/^\d{4}$/, "4-digit postal code"),
    special_instructions: trimmed(500).optional(),
  }),
]);

export const cartItemsSchema = z
  .array(z.object({ variant_id: z.string().uuid(), quantity: z.number().int().min(1).max(100) }))
  .min(1, "Your cart is empty")
  .max(50);

export const checkoutSchema = z.object({
  contact: contactSchema,
  delivery: deliverySchema,
  items: cartItemsSchema,
  save_details: z.boolean().optional(),
  agree: z.literal(true, { message: "Please confirm you've read the reminders" }),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const paymentSchema = z.object({
  order_number: z.string().regex(/^HYA-\d{6}-[A-Z0-9]{4}$/),
  token: z.string().uuid().optional().or(z.literal("")),
  reference_number: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s+/g, ""))
    .refine((v) => /^\d{8,16}$/.test(v), "GCash reference numbers are 8–16 digits"),
  amount: z.coerce.number().positive("Enter the amount you sent").max(1_000_000),
});
