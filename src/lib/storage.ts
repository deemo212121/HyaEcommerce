const base = process.env.NEXT_PUBLIC_SUPABASE_URL;

export function publicImageUrl(path: string | null | undefined, bucket = "product-images") {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${base}/storage/v1/object/public/${bucket}/${path}`;
}
