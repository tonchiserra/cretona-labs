import { defineConfig, devices } from "@playwright/test"

const PUERTO = 3100
const CI = Boolean(process.env.CI)

// Prueba la versión de producción con cuentas descartables. Va en otro puerto para no chocar con pnpm dev.
export default defineConfig({
	testDir: "pruebas",
	outputDir: "node_modules/.cache/pruebas",
	fullyParallel: false,
	workers: 2,
	forbidOnly: CI,
	reporter: [["list"]],
	use: {
		baseURL: `http://localhost:${PUERTO}`,
		locale: "es-AR",
		timezoneId: "America/Argentina/Buenos_Aires",
		trace: "retain-on-failure"
	},
	projects: [
		{
			name: "chrome",
			testIgnore: /seguridad/,
			use: { ...devices["Desktop Chrome"], channel: "chrome" }
		},
		{
			name: "iphone",
			testIgnore: /seguridad/,
			use: { ...devices["iPhone 15"] }
		},
		{
			name: "seguridad",
			testMatch: /seguridad/,
			use: { ...devices["Desktop Chrome"], channel: "chrome" }
		}
	],
	webServer: {
		command: `pnpm build && pnpm start --port ${PUERTO}`,
		url: `http://localhost:${PUERTO}/login`,
		timeout: 180_000
	}
})
