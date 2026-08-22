export type ListingCategory = 'desk' | 'room' | 'floor';
export type DealType = 'rent' | 'sale';
export type ListingStatus = 'draft' | 'active' | 'paused' | 'removed';

export interface Listing {
  id: string;
  sellerId: string;
  category: ListingCategory;
  dealType: DealType;
  title: string;
  description: string;
  priceMinor: number;
  currency: string;
  locationText: string;
  conditionNotes: string | null;
  status: ListingStatus;
  createdAt: string;
}

interface ListingRow {
  id: string;
  seller_id: string;
  category: ListingCategory;
  deal_type: DealType;
  title: string;
  description: string;
  price_minor: number;
  currency: string;
  location_text: string;
  condition_notes: string | null;
  status: ListingStatus;
  created_at: string;
}

function toListing(row: ListingRow): Listing {
  return {
    id: row.id,
    sellerId: row.seller_id,
    category: row.category,
    dealType: row.deal_type,
    title: row.title,
    description: row.description,
    priceMinor: row.price_minor,
    currency: row.currency,
    locationText: row.location_text,
    conditionNotes: row.condition_notes,
    status: row.status,
    createdAt: row.created_at,
  };
}

export interface CreateListingInput {
  sellerId: string;
  category: ListingCategory;
  dealType: DealType;
  title: string;
  description: string;
  priceMinor: number;
  currency: string;
  locationText: string;
  conditionNotes: string | null;
  // Only meaningful for dealType === 'sale' — a rent listing's real
  // availability calendar/slot engine lands in M4.
  stockQuantity: number | null;
}

export async function createListing(db: D1Database, input: CreateListingInput): Promise<string> {
  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO listings
         (id, seller_id, category, deal_type, title, description, price_minor, currency, location_text, condition_notes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')`
    )
    .bind(
      id,
      input.sellerId,
      input.category,
      input.dealType,
      input.title,
      input.description,
      input.priceMinor,
      input.currency,
      input.locationText,
      input.conditionNotes
    )
    .run();

  if (input.dealType === 'sale') {
    const qty = input.stockQuantity ?? 1;
    await db
      .prepare('INSERT INTO stock (listing_id, quantity_total, quantity_available) VALUES (?, ?, ?)')
      .bind(id, qty, qty)
      .run();
  }

  return id;
}

export async function getListingById(db: D1Database, id: string): Promise<Listing | null> {
  const row = await db.prepare('SELECT * FROM listings WHERE id = ?').bind(id).first<ListingRow>();
  return row ? toListing(row) : null;
}

export async function listListingsBySeller(db: D1Database, sellerId: string): Promise<Listing[]> {
  const { results } = await db
    .prepare('SELECT * FROM listings WHERE seller_id = ? ORDER BY created_at DESC')
    .bind(sellerId)
    .all<ListingRow>();
  return results.map(toListing);
}

export async function listListingsByStatus(db: D1Database, status: ListingStatus): Promise<Listing[]> {
  const { results } = await db
    .prepare('SELECT * FROM listings WHERE status = ? ORDER BY created_at ASC')
    .bind(status)
    .all<ListingRow>();
  return results.map(toListing);
}

export async function setListingStatus(
  db: D1Database,
  id: string,
  status: ListingStatus
): Promise<void> {
  await db
    .prepare("UPDATE listings SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
    .bind(status, id)
    .run();
}

export interface ListingImage {
  id: string;
  r2Key: string;
  sortOrder: number;
}

export async function addListingImage(
  db: D1Database,
  listingId: string,
  r2Key: string,
  sortOrder: number
): Promise<void> {
  await db
    .prepare('INSERT INTO listing_images (id, listing_id, r2_key, sort_order) VALUES (?, ?, ?, ?)')
    .bind(crypto.randomUUID(), listingId, r2Key, sortOrder)
    .run();
}

export async function getListingImages(db: D1Database, listingId: string): Promise<ListingImage[]> {
  const { results } = await db
    .prepare('SELECT id, r2_key, sort_order FROM listing_images WHERE listing_id = ? ORDER BY sort_order')
    .bind(listingId)
    .all<{ id: string; r2_key: string; sort_order: number }>();
  return results.map((r) => ({ id: r.id, r2Key: r.r2_key, sortOrder: r.sort_order }));
}

export async function getStockQuantity(
  db: D1Database,
  listingId: string
): Promise<{ total: number; available: number } | null> {
  const row = await db
    .prepare('SELECT quantity_total, quantity_available FROM stock WHERE listing_id = ?')
    .bind(listingId)
    .first<{ quantity_total: number; quantity_available: number }>();
  return row ? { total: row.quantity_total, available: row.quantity_available } : null;
}
