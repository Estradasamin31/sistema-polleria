import { createClient } from "@supabase/supabase-js";
import { projectId, publicAnonKey } from "../../utils/supabase/info";

// Las dos variables deben pertenecer al mismo proyecto. Solo claves públicas.
const envUrl = import.meta.env.VITE_SUPABASE_URL;
const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
if (Boolean(envUrl) !== Boolean(envKey)) {
  throw new Error("Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY juntas.");
}
export const supabase = createClient(
  envUrl || `https://${projectId}.supabase.co`,
  envKey || publicAnonKey,
);
