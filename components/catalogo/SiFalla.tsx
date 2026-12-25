"use client"

import { catchError } from "next/error"

// Si la base no contesta, lo que envuelve no aparece y el resto de la página sigue en pie. No se atrapa en el
// servidor a propósito: así Next se entera de que falló y sigue sirviendo la última página buena.
const SiFalla = catchError(() => null)

export default SiFalla
