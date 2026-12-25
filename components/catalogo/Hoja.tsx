import styles from "./Hoja.module.css"

// Los trazos del isotipo, del manual de marca. HOJA es la planta entera; el centro de la C, sin el corte, es CENTRO.
const HOJA = "M197.75 2.25Q170.74 18.17 157.66 0Q127.53 20.75 110.09 1.11Q83.2 29.54 59.38 14.01Q46.77 50.56 18.07 47.68Q24.65 83.53 0 94.92Q22.35 118.35 9.22 138.77Q35.14 148.77 31.25 168.75Q51.23 164.86 61.23 190.78Q81.65 177.65 105.08 200Q116.47 175.35 152.32 181.93Q149.44 153.23 185.99 140.62Q170.46 116.8 198.89 89.91Q179.25 72.47 200 42.34Q181.83 29.26 197.75 2.25Z"
const CENTRO = "M149.64 33.79Q151.26 33.82 152.85 34.16Q154.44 34.5 155.93 35.13Q157.42 35.77 158.77 36.68Q160.12 37.59 161.26 38.74Q162.41 39.88 163.32 41.23Q164.23 42.58 164.87 44.07Q165.5 45.56 165.84 47.15Q166.18 48.74 166.21 50.36Q166.65 73.35 165.09 88.04Q163.5 104 157.96 119.9Q151.83 136.35 141.25 146.94Q121.71 166.48 99.59 166.38Q76.55 166.27 55.14 144.86Q33.73 123.45 33.62 100.41Q33.52 78.29 53.06 58.75Q71.82 39.99 109 35.26Q124.27 33.31 149.64 33.79Z"
const CORTE = "M210 88.04H123.43C121.97 85.82 120.25 83.7 118.28 81.72C104.65 68.1 83.95 66.72 72.03 78.64C60.11 90.56 61.49 111.27 75.11 124.89C88.73 138.51 109.44 139.89 121.36 127.97C124.1 125.24 126.13 122.04 127.48 118.57H210Z"

// La hoja de cretona, que con el scroll se corta hasta ser la C del logo.
const Hoja = () => (
	<svg className={styles.hoja} viewBox="0 0 200 200" role="img" aria-label="Una hoja de cretona con un corte en forma de C: el isotipo de Cretona Labs">
		<path d={HOJA} className={styles.borde} />
		<path d={CENTRO} className={styles.centro} />
		<path d={CORTE} className={styles.corte} />
	</svg>
)

export default Hoja
