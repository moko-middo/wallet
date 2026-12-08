import { useEffect, useState } from 'react'
import { scheduleSync, STORAGE_SYNCED } from './sync'
import { load } from './storage'

/** localStorage の値を使う。変えたら保存して少しあとに同期し、同期で書きかわったら読み直す */
export function useStored<T>(key: string, initial: T, syncOnChange = true) {
  const [value, setValue] = useState<T>(() => load(key, initial))
  useEffect(() => {
    const reload = () => setValue(load(key, initial))
    window.addEventListener(STORAGE_SYNCED, reload)
    return () => window.removeEventListener(STORAGE_SYNCED, reload)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const update = (fn: (prev: T) => T) => {
    setValue((prev) => {
      const next = fn(prev)
      localStorage.setItem(key, JSON.stringify(next))
      return next
    })
    if (syncOnChange) scheduleSync()
  }
  return [value, update] as const
}
