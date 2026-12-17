import { S as Signal, n as noop, i as isSignal } from "./signal-DpLAi1GD.js";
import { b, s } from "./signal-DpLAi1GD.js";
class Writable extends Signal {
  #value = void 0;
  #initial = void 0;
  #previous = void 0;
  constructor(value) {
    super(), this.#initial = value, this.#value = value;
  }
  get value() {
    return this.#value;
  }
  set value(value) {
    this.#previous = this.#value, this.#value = value, this.#value !== this.#previous && this.dispatch(this.#value, this.#previous);
  }
  get previous() {
    return this.#previous;
  }
  set previous(value) {
    throw new Error("Cannot manually set previous value");
  }
  get initial() {
    return this.#initial;
  }
  set initial(value) {
    throw new Error("Cannot manually set initial value");
  }
  reset = () => {
    this.value = this.#initial;
  };
  toggle = () => {
    this.value = !this.value;
  };
  /** Type coercion **/
  valueOf() {
    return Number(this.value);
  }
  toString() {
    return JSON.stringify(this.value);
  }
  toJSON() {
    return this.value;
  }
}
function writable(v) {
  return new Writable(v);
}
class Derived extends Writable {
  #value = void 0;
  #previous = void 0;
  #dispatched = void 0;
  // Last value known by the listeners
  #source = void 0;
  #sources = [];
  #inputs = void 0;
  // Sources values used to compute the current value
  #callback = noop;
  #connected = !1;
  /**
   * @param {<Signal>|<Signal>[]} source - either a Signal or an array of Signal
   */
  constructor(source, callback) {
    super(), this.#source = source, this.#sources = Array.isArray(source) ? source : [source], this.#callback = callback, this.#derive();
  }
  get value() {
    return this.#refresh(), this.#value;
  }
  set value(v) {
    throw new Error("Cannot set value of a derived Signal");
  }
  get previous() {
    return this.#refresh(), this.#previous;
  }
  set previous(value) {
    throw new Error("Cannot manually set previous value");
  }
  subscribe(fn, ctx, once) {
    const node = super.subscribe(fn, ctx, once);
    return this.#connect(), node;
  }
  unsubscribe(fn, ctx) {
    super.unsubscribe(fn, ctx), this._first || this.#disconnect();
  }
  unsubscribeAll() {
    super.unsubscribeAll(), this.#disconnect();
  }
  #connect() {
    if (!this.#connected) {
      this.#connected = !0, this.#dispatched = this.value;
      for (const signal of this.#sources) signal.subscribe(this.#handleSource);
    }
  }
  #disconnect() {
    if (this.#connected) {
      this.#connected = !1;
      for (const signal of this.#sources) signal.unsubscribe(this.#handleSource);
    }
  }
  // Derive only if a source value has changed since the last derivation
  #refresh() {
    this.#sources.some((signal, i) => signal.value !== this.#inputs[i]) && this.#derive();
  }
  #derive() {
    this.#inputs = this.#sources.map((signal) => signal.value);
    const value = this.#callback(
      Array.isArray(this.#source) ? this.#inputs : this.#inputs[0],
      this.#value
    );
    value !== this.#value && (this.#previous = this.#value, this.#value = value);
  }
  // Always derive, as a source can be manually dispatched after a mutation.
  // Compare to the last dispatched value and not to the previous one, as the
  // current value may already have been refreshed by a read
  #handleSource = () => {
    this.#derive();
    const previous = this.#dispatched;
    this.#value !== previous && (this.#dispatched = this.#value, this.dispatch(this.#value, previous));
  };
}
function derived(signals, callback) {
  return new Derived(signals, callback);
}
class Slot extends Writable {
  #source = void 0;
  #onSourceChange = (value) => {
    this.value = value;
  };
  fill(source) {
    this.#source && this.#source.unsubscribe(this.#onSourceChange), this.#source = source, this.value = source.value, source.subscribe(this.#onSourceChange);
  }
}
function slot() {
  return new Slot();
}
const not = (signal) => derived(signal, (value) => !value);
function persist(key, value, {
  encode = JSON.stringify,
  decode = (value2) => {
    try {
      return JSON.parse(value2);
    } catch {
      return value2;
    }
  }
} = {}) {
  const NS = window.location.pathname + "__", item = localStorage.getItem(NS + key), initial = encode(value), signal = writable(item ? decode(item) : value);
  return item === null && localStorage.setItem(NS + key, encode(signal.value)), signal.persist = (value2) => localStorage.setItem(NS + key, encode(value2)), signal.subscribe(signal.persist), signal.isInitial = derived(signal, (value2) => encode(value2) === initial), signal.reset = () => {
    signal.value = decode(initial), localStorage.removeItem(NS + key);
  }, signal;
}
const $ = function(value, derivation, signal = writable, ...params) {
  if (typeof derivation == "function") {
    const signals = Array.isArray(value) ? value.map((v) => $(v, null, signal)) : $(value, null, signal);
    return derived(signals, derivation);
  } else return isSignal(value) ? value : signal(value, ...params);
};
export {
  $,
  Derived,
  Slot,
  Writable,
  b as batch,
  derived,
  isSignal,
  not,
  persist,
  s as signal,
  slot,
  writable
};
//# sourceMappingURL=state.js.map
