import Component from './Component.js'
import { isSignal } from '../state/signal'

// Defined specs, sorted by specificity
const Props = new Proxy({
  required: (...tests) => new Required(tests.length > 1 ? tests : tests[0]),

  // Instances
  SVGElement: value => value instanceof SVGElement,
  Element: value => value instanceof Element,
  Component: value => value instanceof Component,
  Signal: value => isSignal(value),

  // Primitives
  number: value => typeof value === 'number',
  string: value => typeof value === 'string',
  boolean: value => typeof value === 'boolean',
  function: value => typeof value === 'function',
  array: value => Array.isArray(value),
  object: value => typeof value === 'object' && !Array.isArray(value),

  // Special types

  enum: (...values) => {
    const fn = value => values.includes(value)
    Object.defineProperty(fn, 'name', { value: `enum(${values.map(v => JSON.stringify(v)).join('|')})` })
    return fn
  },

  instanceOf: Class => {
    const fn = value => value instanceof Class
    Object.defineProperty(fn, 'name', { value: `instanceOf(${Class.name})` })
    return fn
  },

  arrayOf: test => {
    const tests = Array.isArray(test) ? test : [test]
    const fn = value => Array.isArray(value) && value.every(v => tests.some(t => t(v)))
    Object.defineProperty(fn, 'name', { value: `arrayOf(${tests.map(t => t.name).join('|')})` })
    return fn
  },

  schema: schema => {
    const fn = value => typeof value === 'object' && value !== null && !Array.isArray(value) &&
      Object.entries(schema).every(([key, test]) => {
        const tests = Array.isArray(test) ? test : [test]
        return tests.some(t => t(value[key]))
      })
    Object.defineProperty(fn, 'name', { value: `schema(${Object.keys(schema).join(',')})` })
    return fn
  }
}, {
  get (target, key) {
    if (key in target) return target[key]
    throw new TypeError(`Props.${key} is not a valid prop type`)
  }
})

const FACTORIES = ['required', 'enum', 'instanceOf', 'arrayOf', 'schema']

function typeOf (value) {
  if (value === null) return 'null'
  const [type] = Object.entries(Props).find(([k, t]) => !FACTORIES.includes(k) && t(value)) ?? []
  return type
}

export function validate (props, schema, name = '') {
  for (const prop in schema) {
    const value = props[prop]
    const spec = schema[prop]

    if (spec instanceof Required) {
      const tests = Array.isArray(spec.test) ? spec.test : [spec.test]
      const label = tests.map(t => t.name).join('|')
      if (value === undefined || value === null) {
        throw new TypeError(`<${name} ${prop}={${label}} /> is required`)
      }
      if (!tests.some(t => t(value))) {
        throw new TypeError(`<${name} ${prop}={${typeOf(value)}} /> must be {${label}}`)
      }
      continue
    }

    if (value === undefined || value === null) continue

    const tests = Array.isArray(spec) ? spec : [spec]
    if (!tests.some(t => t(value))) {
      console.warn(`<${name} ${prop}={${tests.map(t => t.name).join('|')}} /> is {${typeOf(value)}}`)
    }
  }
}

class Required {
  test
  constructor (test) { this.test = test }
}

export default Props
