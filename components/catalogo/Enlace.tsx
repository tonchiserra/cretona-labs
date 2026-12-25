import Link from "next/link"
import type { ReactNode } from "react"

type Props = { href: string, className?: string, children: ReactNode }

// Lo que se carga en el panel puede ser una dirección de esta web o de otra.
const Enlace = ({ href, className, children }: Props) => (
	href.startsWith("/")
		? <Link href={href} className={className}>{children}</Link>
		: <a href={href} className={className} target="_blank" rel="noopener">{children}</a>
)

export default Enlace
