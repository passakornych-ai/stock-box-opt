'use client'

const THEME_KEY = 'fifo_dark_mode'
const THEME_EVENT = 'fifo-theme-change'

export function getSavedDarkMode(): boolean {
  if (typeof window === 'undefined') return false
  return localStorage.getItem(THEME_KEY) === 'true'
}

export function setSavedDarkMode(isDark: boolean) {
  if (typeof window === 'undefined') return
  localStorage.setItem(THEME_KEY, String(isDark))
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: isDark }))
}

export function subscribeDarkMode(callback: (isDark: boolean) => void) {
  if (typeof window === 'undefined') return () => {}

  const onCustomChange = (e: Event) => {
    const customEvent = e as CustomEvent<boolean>
    callback(Boolean(customEvent.detail))
  }

  const onStorageChange = (e: StorageEvent) => {
    if (e.key === THEME_KEY) {
      callback(e.newValue === 'true')
    }
  }

  window.addEventListener(THEME_EVENT, onCustomChange)
  window.addEventListener('storage', onStorageChange)

  return () => {
    window.removeEventListener(THEME_EVENT, onCustomChange)
    window.removeEventListener('storage', onStorageChange)
  }
}