import { describe, it, expect, vi } from 'vitest'
import { Derived } from '../../lib/state/derived.js'
import writable from '../../lib/state/writable.js'
import derived from '../../lib/state/derived.js'
import { batch } from '../../lib/state/signal.js'

describe('derived', () => {
  it('computes initial value immediately', () => {
    expect(derived(writable(3), v => v * 2).value).toBe(6)
  })

  it('recomputes when source changes', () => {
    const w = writable(1)
    const d = derived(w, v => v + 10)
    w.value = 4
    expect(d.value).toBe(14)
  })

  it('dispatches to subscribers on change', () => {
    const w = writable(1)
    const d = derived(w, v => v * 2)
    const fn = vi.fn()
    d.subscribe(fn)
    w.value = 5
    expect(fn).toHaveBeenCalledWith(10, 2)
  })

  it('does not dispatch when derived value is unchanged', () => {
    const w = writable(1)
    const fn = vi.fn()
    derived(w, () => 'constant').subscribe(fn)
    w.value = 2
    expect(fn).not.toHaveBeenCalled()
  })

  it('tracks previous value', () => {
    const w = writable(1)
    const d = derived(w, v => v * 2)
    expect(d.previous).toBeUndefined()
    w.value = 5
    expect(d.value).toBe(10)
    expect(d.previous).toBe(2)
    w.value = 10
    expect(d.value).toBe(20)
    expect(d.previous).toBe(10)
  })

  it('passes previous derived value to callback', () => {
    const w = writable(1)
    const seen = []
    const d = derived(w, (v, prev) => { seen.push({ v, prev }); return v * 2 })
    d.subscribe(() => {}) // Not derived on each change without a listener
    w.value = 5
    w.value = 10
    expect(seen).toEqual([
      { v: 1, prev: undefined },
      { v: 5, prev: 2 },
      { v: 10, prev: 10 },
    ])
  })

  it('throws on value assignment', () => {
    expect(() => { derived(writable(1), v => v).value = 2 }).toThrow()
  })

  it('accepts multiple sources as array', () => {
    const a = writable(2)
    const b = writable(3)
    const d = derived([a, b], ([av, bv]) => av + bv)
    expect(d.value).toBe(5)
    a.value = 10
    expect(d.value).toBe(13)
    b.value = 7
    expect(d.value).toBe(17)
  })

  it('is an instance of Derived', () => {
    expect(derived(writable(1), v => v)).toBeInstanceOf(Derived)
  })
})

// ─── source subscription ──────────────────────────────────────────────────────

function countSubscribers (signal) {
  let n = 0
  for (let node = signal._first; node; node = node.next) n++
  return n
}

describe('derived source subscription', () => {
  it('does not subscribe to its source while nothing listens to it', () => {
    const w = writable(1)
    derived(w, v => v * 2)
    expect(countSubscribers(w)).toBe(0)
  })

  it('subscribes once to its source, whatever the number of listeners', () => {
    const w = writable(1)
    const d = derived(w, v => v * 2)
    d.subscribe(() => {})
    d.subscribe(() => {})
    expect(countSubscribers(w)).toBe(1)
  })

  it('unsubscribes from all its sources when the last listener leaves', () => {
    const a = writable(1)
    const b = writable(2)
    const d = derived([a, b], ([a, b]) => a + b)
    const fn1 = vi.fn()
    const fn2 = vi.fn()
    d.subscribe(fn1)
    d.subscribe(fn2)

    d.unsubscribe(fn1)
    expect([a, b].map(countSubscribers)).toEqual([1, 1])
    d.unsubscribe(fn2)
    expect([a, b].map(countSubscribers)).toEqual([0, 0])
  })

  it('unsubscribes from its source after unsubscribeAll', () => {
    const w = writable(1)
    const d = derived(w, v => v * 2)
    d.subscribe(() => {})
    d.unsubscribeAll()
    expect(countSubscribers(w)).toBe(0)
  })

  it('unsubscribes from its source after a subscribeOnce listener fired', () => {
    const w = writable(1)
    const d = derived(w, v => v * 2)
    const fn = vi.fn()
    d.subscribeOnce(fn)
    w.value = 2
    w.value = 3
    expect(fn).toHaveBeenCalledTimes(1)
    expect(countSubscribers(w)).toBe(0)
  })

  it('releases the whole chain of derived signals', () => {
    const w = writable(1)
    const double = derived(w, v => v * 2)
    const label = derived(double, v => `${v}px`)
    const fn = vi.fn()
    label.subscribe(fn)
    w.value = 2
    expect(fn).toHaveBeenCalledWith('4px', '2px')

    label.unsubscribe(fn)
    expect([w, double].map(countSubscribers)).toEqual([0, 0])
  })

  it('dispatches again after being released then listened to', () => {
    const w = writable(1)
    const d = derived(w, v => v * 2)
    const fn = vi.fn()
    d.subscribe(fn)
    d.unsubscribe(fn)
    w.value = 5
    d.subscribe(fn)
    w.value = 6
    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith(12, 10)
  })

  it('keeps the same reference between reads while its source is unchanged', () => {
    const d = derived(writable(1), v => ({ v }))
    expect(d.value).toBe(d.value)
  })

  // A source listener registered before the derived signal connects is called first
  it('is up to date when read from an earlier listener of its source', () => {
    const w = writable(1)
    const d = derived(w, v => v * 2)
    const seen = []
    const fn = vi.fn()
    w.subscribe(() => seen.push(d.value))
    d.subscribe(fn)
    w.value = 5
    expect(seen).toEqual([10])
    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith(10, 2)
  })

  it('is up to date when read inside a batch', () => {
    const w = writable(1)
    const d = derived(w, v => v * 2)
    const fn = vi.fn()
    d.subscribe(fn)
    batch(() => {
      w.value = 5
      expect(d.value).toBe(10)
    })
    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith(10, 2)
  })
})
