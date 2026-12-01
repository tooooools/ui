/* global localStorage */
import { describe, it, expect, beforeEach } from 'vitest'
import persist from '../../lib/state/persist.js'

const NS = '/__'

beforeEach(() => {
  const store = new Map()
  globalThis.window = { location: { pathname: '/' } }
  globalThis.localStorage = {
    getItem: key => store.has(key) ? store.get(key) : null,
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: key => store.delete(key)
  }
})

describe('persist', () => {
  it('restores the stored value', () => {
    persist('a', 0).value = 3
    expect(persist('a', 0).value).toBe(3)
  })

  it('exposes whether the value is the initial one', () => {
    const p = persist('a', [1, 2])
    expect(p.isInitial.value).toBe(true)
    p.value = [3]
    expect(p.isInitial.value).toBe(false)
    p.value = [1, 2]
    expect(p.isInitial.value).toBe(true)
  })

  it('compares against the code default, not the stored value', () => {
    persist('a', 0).value = 3
    expect(persist('a', 0).isInitial.value).toBe(false)
  })

  it('resets to the initial value and clears storage', () => {
    const p = persist('a', { x: 1 })
    p.value = { x: 2 }
    p.reset()
    expect(p.value).toEqual({ x: 1 })
    expect(p.isInitial.value).toBe(true)
    expect(localStorage.getItem(NS + 'a')).toBe(null)
  })

  it('resets to an unmutated copy of the initial value', () => {
    const initial = [1]
    const p = persist('a', initial)
    p.value.push(2)
    initial.push(3)
    p.reset()
    expect(p.value).toEqual([1])
  })
})
