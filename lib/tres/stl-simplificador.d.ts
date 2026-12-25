// @types/three trae los tipos del descompresor de meshoptimizer pero no los del simplificador.
declare module "three/addons/libs/meshopt_simplifier.module.js" {
	type Opcion = "LockBorder" | "Sparse" | "ErrorAbsolute" | "Prune" | "Regularize" | "RegularizeLight" | "Permissive"

	export const MeshoptSimplifier: {
		ready: Promise<void>
		supported: boolean
		// Devuelve el índice nuevo, sobre los mismos vértices, y cuánto se desvió.
		simplify: (
			indice: Uint32Array,
			posiciones: Float32Array,
			paso: number,
			largo: number,
			desvioMaximo: number,
			opciones?: Opcion[]
		) => [Uint32Array, number]
	}
}
