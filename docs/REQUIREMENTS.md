# From Hya — Jotform to e-commerce requirements

Source form: <https://form.jotform.com/263202175436452> ("✿ Welcome to From Hya ✿"), reviewed 30 Nov 2026.
The form belongs to a different Jotform account, so it was analysed from its public page and embedded form data.

## 1. Current form structure

| Page | Content |
|---|---|
| 1. Welcome | Header image, shop intro, "A little note" thanking PlannerCon (Table 216) buyers. Says shipping starts in the **first** week of December and the shipping fee will be invoiced before dispatch. |
| 2. Catalog | One Jotform product list, filtered by category (All, Sticker Sheet, Washi Tape, Memos & Paper, Misc. & Extras). Each product has photos, a description, a quantity dropdown, an optional option table, and an item subtotal. A running total sits at the bottom. |
| 3. Customer info | Full name (first + last), nickname, email, Instagram username, phone. All required. |
| 4. Fulfillment and payment | Delivery choice (PlannerCon pick-up on 29 Nov 2026, or J&T shipping from Valenzuela starting the **second** week of December), delivery address, payment note, two QR images, receipt screenshot upload (required), special instructions, reminders, submit. A hidden spam-trap field is included. |

## 2. Products, options and prices

Prices are in PHP. "Qty" is the maximum per order.

| # | Product (as on form) | Category | Options → price | Qty | Photos |
|---|---|---|---|---|---|
| 1 | 2027 Calendar Art Print (A3) | *uncategorised* | Material: Glossy / Matte → 270 | 10 | 1 |
| 2 | PRE- ORDER Days & Details (journaling charm, 2.3 cm, wooden base) | *uncategorised* | Design: Goodnight / At home / Coffee & Journal / Happy Mail → 279 | not set | 4 |
| 3 | DSO1 - Softly, Always (9×14 cm, glitter vinyl matte) | Sticker Sheet | — → 85 | 5 | 1 |
| 4 | DS03- Dear Somewhere | Sticker Sheet | Vinyl Glossy (clear backing) → 120 · Vinyl Matte → 85 | 10 each | 2 |
| 5 | DS02 - Hydrangeas | Sticker Sheet | Vinyl Glossy (clear backing) → 120 | 10 | 1 |
| 6 | DS04-Sent on wings | Sticker Sheet | Glossy 120 · Matte 85 | 10 each | 2 |
| 7 | DS05 - Matcha Days | Sticker Sheet | Glossy 120 · Matte 85 | 10 each | 1 |
| 8 | DS06- Among the flower | Sticker Sheet | Glossy 120 · Matte 85 | 10 each | 1 |
| 9 | DS07 - Stationery Things | Sticker Sheet | Glossy 120 · Matte 85 | 10 each | 2 |
| 10 | DS08 - Flowers, bloom | Sticker Sheet | Vinyl Glossy (clear backing) → 120 | 10 | 1 |
| 11 | Mails & Notes – Word Stickers (pearl glossy vinyl) | Sticker Sheet | Color: Dark Blue / Brown → 60 | 10 each | 2 |
| 12 | Words Sticker | Sticker Sheet | Set: Keep / Life / Cafe / Adventure → 49; Word Set - Glossy / Word Set - Matte → 180. Each set also has Type: Paper Glossy / Paper Matte | 10 each | 6 |
| 13 | DS09 - Little Luck (matte vinyl, holographic lamination) | Sticker Sheet | — → 120 | 10 | 3 |
| 14 | Weekly Sticker (9×14 washi sticker) | Sticker Sheet | — → 120 | 10 | 1 |
| 15 | DS09 - Merry Days (vinyl glitter matte) | Sticker Sheet | — → 85 | 10 | 1 |
| 16 | In Bloom - Washi Tape (15mm × 10m) | Washi Tape | — → 200 | 10 | 3 |
| 17 | My Dearest - Washi Tape (20mm × 10m) | Washi Tape | — → 220 | 10 | 4 |
| 18 | Slow Life - Washi Tape (20mm × 10m) | Washi Tape | — → 220 | 10 | 2 |
| 19 | Life's Note (special paper, 24 pcs) | Memos & Paper | — → 110 | 10 | 1 |
| 20 | Traveler's Note – Note Paper (20 pcs) | Memos & Paper | Design: Record your travel / A note to remember → 149 | 10 each | 2 |
| 21 | MOOD & WEATHER LOGS (10 sheets, 2 colors) | Memos & Paper | — → 80 | 5 | 1 |
| 22 | ₊‧ OOPSIE PACK (random misprints / miscuts) | Misc. & Extras | — → 89 | 2 | 1 |

In total: 22 products, 44 sellable variants and 43 product photos.

## 3. Calculations

- Item subtotal = unit price × quantity, per option row.
- Form total = sum of item subtotals.
- There are no tax, discount or shipping lines. Shipping is invoiced separately before dispatch.
- Full payment of the total is required when the form is submitted.

## 4. Conditional logic and pre-order rules

- The delivery address is shown only when the delivery answer is "Yes" (shipping). It is hidden otherwise.
- The whole form is described as a pre-order ("All items are pre-order and will be prepared especially for you"). Only "Days & Details" is labelled PRE-ORDER in its name.
- The form states no order cut-off date and no stock limits beyond the per-order quantity caps.

## 5. Customer information collected

First name, last name, nickname, email, Instagram username, phone, delivery method, address (street, line 2, city, province, postal code), special instructions and payment screenshot.

## 6. Problems found and how the new store handles them

| Issue in the form | New store |
|---|---|
| Shipping start date contradicts itself (first vs second week of December) | One editable "announcement" and "shipping note" in Store settings |
| Email field is prefilled with the shop's own address (fromhyaa@gmail.com), so customers may submit the wrong email | Empty field, validated, and prefilled from the customer's account |
| The upload note says to upload *any image as a placeholder* if the upload fails, so the payment proof is unreliable | Receipt is compressed in the browser (stays readable), checked on the server, and paired with a required GCash reference number and amount |
| No order number, so payments are confirmed by Instagram DM | Each order gets a number (HYA-YYMMDD-XXXX), a private status page, and a payment history |
| No stock tracking, so overselling is possible | Optional stock per variant, locked during checkout so two buyers can't take the last item |
| Prices come from the form and can't be checked | Prices are always recalculated on the server from the database |
| Customers can't track orders or fix a rejected payment | Customers see a status timeline and can resubmit a rejected proof |
| Two products have no category | New categories added: "Journaling Charms" and "Prints & Calendars" |
| "DSO1" uses the letter O instead of zero | Renamed to "DS01 - Softly, Always" |
| "DS09" is used for two different products (Little Luck and Merry Days) | Names kept as-is. **Owner to confirm the correct code for Merry Days.** |
| The Mood & Weather Logs description was copied from Traveler's Note | Replaced with a neutral description. **Owner to review.** |
| "Word Set - Glossy/Matte" also has a separate Paper Glossy/Matte type, which is redundant | Kept as 12 variants to match the form. **Owner to confirm whether the Type option applies to Word Sets.** |
| The PlannerCon pick-up date (29 Nov 2026) has passed | Pick-up is **off** by default and can be switched on with new details in Store settings |
| The form says all items are pre-order, but only one product is labelled | Only Days & Details is marked pre-order. Any product can be switched to pre-order in admin, with a note and an expected ship date. |

## 7. Requirements for the new store

1. **Catalog**: categories, products with several photos, options of up to 3 dimensions (e.g. Set × Type), a price, optional stock and a per-order maximum for each variant, a featured flag, a pre-order flag with note and ship date, and a visibility toggle.
2. **Customer accounts** (optional for checkout): sign up, sign in, password reset, saved details and address, and order history.
3. **Checkout**: cart saved on the device, live price and stock re-check, the same customer fields as the form, shipping or pick-up with the address required only for shipping, special instructions, and agreement to the policy reminders.
4. **GCash manual payment**: the store QR code, amount due, reference number, amount sent, and a compressed receipt upload. An admin approves or rejects each proof, and the customer can resubmit after a rejection. A shipping fee added later creates a balance due.
5. **Order management**: separate payment and fulfillment statuses, filters, tracking number, customer-visible updates, private notes, cancellation (stock is returned), refund marking and CSV export.
6. **Dashboard**: payments collected, order counts, payments waiting for review, best sellers, low stock, customers and an activity log.
7. **Sleeping data**: finished or abandoned orders with no activity for 7 days, and admin logs older than 7 days, are moved out of the active views every night. They stay available on request and wake up when anything changes.
8. **Images**: product photos are stored as 1200px WebP (quality 75%), receipts as 1600px WebP (quality 82%) so text stays readable, and the QR code as 1000px (quality 92%).
