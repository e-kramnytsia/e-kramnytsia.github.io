// Кошик зберігається в браузері покупця (localStorage): реєстрації немає.
// Ми запам'ятовуємо лише id товарів (цифровий товар купується в одному примірнику);
// назви й ціни щоразу беруться з актуального каталогу.
import { useSyncExternalStore } from 'react'

const KEY = 'shop-cart'
const listeners = new Set<() => void>()

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

let ids: string[] = read()

function set(next: string[]) {
  ids = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* приватний режим: кошик живе, поки відкрита вкладка */
  }
  listeners.forEach((l) => l())
}

// Кошик, змінений в іншій вкладці, оновлюється й тут
window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    ids = read()
    listeners.forEach((l) => l())
  }
})

export const cart = {
  add: (id: string) => ids.includes(id) || set([...ids, id]),
  remove: (id: string) => set(ids.filter((x) => x !== id)),
  clear: () => set([]),
  /** Прибрати зі списку товари, яких уже немає в каталозі */
  keepOnly: (valid: Set<string>) => set(ids.filter((x) => valid.has(x))),
}

export function useCart(): string[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => ids,
  )
}
