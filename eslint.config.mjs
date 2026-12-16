import { defineConfig, globalIgnores } from "eslint/config"
import nextVitals from "eslint-config-next/core-web-vitals"
import nextTs from "eslint-config-next/typescript"

export default defineConfig([
	...nextVitals,
	...nextTs,
	{
		rules: {
			// En este proyecto se usa let por defecto y const solo para constantes de verdad.
			"prefer-const": "off",
			semi: ["error", "never"],
			quotes: ["error", "double", { avoidEscape: true }]
		}
	},
	globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "lib/supabase/tipos.ts"])
])
