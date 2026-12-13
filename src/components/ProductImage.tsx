import { useState } from 'react'
import { imgSrc } from '../media'
import { categoryIcon } from '../site'

interface Props {
  images: string[]
  category: string
  width?: number
  alt?: string
  className?: string
}

/** Перша картинка товару; якщо її немає або вона не завантажилась, показується значок категорії. */
export default function ProductImage({ images, category, width = 600, alt = '', className = '' }: Props) {
  const [failed, setFailed] = useState(false)
  const src = images[0]
  if (!src || failed) {
    return (
      <span className={`pimg pimg--empty ${className}`} aria-hidden>
        {categoryIcon(category)}
      </span>
    )
  }
  return (
    <img className={`pimg ${className}`} src={imgSrc(src, width)} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
  )
}
