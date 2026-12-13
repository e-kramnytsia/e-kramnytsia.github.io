import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { applyTheme, currentTheme, groupNames, loadThemeFonts, themes } from '../themes'

const groups = ['bold', 'classic'] as const

export default function ThemeSwitcher() {
  const [current, setCurrent] = useState(currentTheme)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const active = themes.find((t) => t.id === current) ?? themes[0]

  useEffect(() => {
    if (!open) return
    // Підвантажити шрифти всіх тем, щоб у списку було видно, як виглядає кожна
    themes.forEach((t) => loadThemeFonts(t.id))
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="theme-switcher" ref={ref}>
      <button
        type="button"
        className="theme-switcher__toggle"
        aria-haspopup="true"
        aria-expanded={open}
        title="Змінити стиль сайту"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="theme-switcher__swatch" style={{ '--swatch': active.swatch } as CSSProperties} />
        <span className="theme-switcher__label">{active.name}</span>
      </button>
      {open && (
        <ul className="theme-switcher__list" role="menu" aria-label="Стиль сайту">
          {groups.map((g) => (
            <Fragment key={g}>
              <li className="theme-switcher__group" role="presentation">{groupNames[g]}</li>
              {themes
                .filter((t) => t.group === g)
                .map((t) => (
                  <li key={t.id} role="none">
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={current === t.id}
                      className="theme-switcher__item"
                      onClick={() => {
                        applyTheme(t.id)
                        setCurrent(t.id)
                        setOpen(false)
                      }}
                    >
                      <span className="theme-switcher__swatch" style={{ '--swatch': t.swatch } as CSSProperties} />
                      <span className="theme-switcher__text">
                        <span className="theme-switcher__name" data-theme={t.id}>{t.name}</span>
                        <span className="theme-switcher__desc">{t.description}</span>
                      </span>
                    </button>
                  </li>
                ))}
            </Fragment>
          ))}
        </ul>
      )}
    </div>
  )
}
