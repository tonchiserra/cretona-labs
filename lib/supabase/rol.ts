// El rol va en app_metadata: cada uno lo puede leer en su sesión, pero no cambiárselo. Acá sirve para saber qué
// mostrar; las que mandan son las políticas de la base, que lo miran en la cuenta y no en la sesión.
export const esAdmin = ({ app_metadata }: { app_metadata?: Record<string, unknown> }): boolean => app_metadata?.rol === "admin"
