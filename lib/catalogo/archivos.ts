// En la base se guarda la ruta adentro del bucket. La dirección completa se arma acá.
export const urlDeArchivo = (ruta: string): string => (
	`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/catalogo/${ruta}`
)
