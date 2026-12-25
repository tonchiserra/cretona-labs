import "server-only"
import { createClient } from "@supabase/supabase-js"
import type { Database } from "./tipos"

// Sin sesión ni cookies: ve lo mismo que cualquiera. Por eso se puede usar adentro de "use cache".
export const crearClientePublico = () => createClient<Database>(
	process.env.NEXT_PUBLIC_SUPABASE_URL!,
	process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
	{ auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
)
