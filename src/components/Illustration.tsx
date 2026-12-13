import type { CSSProperties } from 'react'

interface Props {
  src: string
  className?: string
  label?: string
}

// Малюнок-контур, який фарбується в кольори поточної теми.
// Підходять SVG або PNG з прозорим тлом: колір береться з CSS (background).
export default function Illustration({ src, className = '', label }: Props) {
  return (
    <span
      className={`illus ${className}`}
      // mask-image задаємо прямо в style: так адреса рахується від сторінки, а не від файлу CSS
      style={{ maskImage: `url("./${src}")`, WebkitMaskImage: `url("./${src}")` } as CSSProperties}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  )
}
