// El rol va en app_metadata: cada uno lo puede leer en su sesión, pero no cambiárselo. Es el mismo dato que
// miran las políticas de la base, que son las que mandan.
export const esAdmin = ({ app_metadata }: { app_metadata?: Record<string, unknown> }): boolean => app_metadata?.rol === "admin"
