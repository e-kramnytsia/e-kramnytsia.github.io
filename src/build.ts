// Версія береться з package.json, час підставляється під час збірки (vite.config.ts)
declare const __APP_VERSION__: string
declare const __BUILD_TIME__: string

const time = new Intl.DateTimeFormat('uk-UA', {
  timeZone: 'Europe/Kyiv',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
}).format(new Date(__BUILD_TIME__))

/** «v9.0 · 27.12.2026, 18:55» */
export const buildInfo = `v${__APP_VERSION__.split('.').slice(0, 2).join('.')} · ${time}`
