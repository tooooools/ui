import { Writable } from './writable'
import noop from '../utils/noop'

/**
 * A Derived only subscribes to its sources while something listens to it, so
 * that it can be garbage collected once its last listener is gone.
 * Its value is checked against its sources on every read, and is therefore
 * always up to date, even without any listener or inside a batch.
 */
class Derived extends Writable {
  #value = undefined
  #previous = undefined
  #dispatched = undefined // Last value known by the listeners

  #source = undefined
  #sources = []
  #inputs = undefined // Sources values used to compute the current value
  #callback = noop
  #connected = false

  /**
   * @param {<Signal>|<Signal>[]} source - either a Signal or an array of Signal
   */
  constructor (source, callback) {
    super()

    this.#source = source
    this.#sources = Array.isArray(source) ? source : [source]
    this.#callback = callback

    this.#derive()
  }

  get value () {
    this.#refresh()
    return this.#value
  }

  set value (v) { throw new Error('Cannot set value of a derived Signal') }

  get previous () {
    this.#refresh()
    return this.#previous
  }

  set previous (value) { throw new Error('Cannot manually set previous value') }

  subscribe (fn, ctx, once) {
    const node = super.subscribe(fn, ctx, once)
    this.#connect()
    return node
  }

  unsubscribe (fn, ctx) {
    super.unsubscribe(fn, ctx)
    if (!this._first) this.#disconnect()
  }

  unsubscribeAll () {
    super.unsubscribeAll()
    this.#disconnect()
  }

  #connect () {
    if (this.#connected) return
    this.#connected = true
    this.#dispatched = this.value
    for (const signal of this.#sources) signal.subscribe(this.#handleSource)
  }

  #disconnect () {
    if (!this.#connected) return
    this.#connected = false
    for (const signal of this.#sources) signal.unsubscribe(this.#handleSource)
  }

  // Derive only if a source value has changed since the last derivation
  #refresh () {
    if (this.#sources.some((signal, i) => signal.value !== this.#inputs[i])) this.#derive()
  }

  #derive () {
    this.#inputs = this.#sources.map(signal => signal.value)
    const value = this.#callback(
      Array.isArray(this.#source) ? this.#inputs : this.#inputs[0],
      this.#value
    )

    if (value === this.#value) return
    this.#previous = this.#value
    this.#value = value
  }

  // Always derive, as a source can be manually dispatched after a mutation.
  // Compare to the last dispatched value and not to the previous one, as the
  // current value may already have been refreshed by a read
  #handleSource = () => {
    this.#derive()

    const previous = this.#dispatched
    if (this.#value === previous) return
    this.#dispatched = this.#value
    this.dispatch(this.#value, previous)
  }
}

export { Derived }
export default function derived (signals, callback) {
  return new Derived(signals, callback)
}
