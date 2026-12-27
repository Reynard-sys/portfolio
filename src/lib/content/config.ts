/** The content database. Both values are public by design: row rules decide what a visitor can read. */
export const CONTENT_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://ssboxlznybwhxtpkhdfl.supabase.co";
export const CONTENT_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_LQbKLGdYCYau7mAeJ_crEQ_ZI_-ljqX";

export const mediaUrl = (path: string) =>
  `${CONTENT_URL}/storage/v1/object/public/media/${path.split("/").map(encodeURIComponent).join("/")}`;
