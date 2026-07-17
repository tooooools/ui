import { describe, it, expect, vi } from 'vitest'
import signal from '../../lib/state/signal'

globalThis.Element = class Element {}
globalThis.SVGElement = class SVGElement extends Element {}

const { default: Props, validate } = await import('../../lib/jsx/Props.js')

// ─── type predicates ─────────────────────────────────────────────────────────

describe('Props types', () => {
  it('number', () => { expect(Props.number(1)).toBe(true); expect(Props.number('x')).toBe(false) })
  it('string', () => { expect(Props.string('x')).toBe(true); expect(Props.string(1)).toBe(false) })
  it('boolean', () => { expect(Props.boolean(true)).toBe(true); expect(Props.boolean(1)).toBe(false) })
  it('function', () => { expect(Props.function(() => {})).toBe(true); expect(Props.function(1)).toBe(false) })
  it('array', () => { expect(Props.array([])).toBe(true); expect(Props.array({})).toBe(false) })
  it('object', () => { expect(Props.object({})).toBe(true); expect(Props.object([])).toBe(false) })
  it('Element', () => { expect(Props.Element(new Element())).toBe(true); expect(Props.Element('x')).toBe(false) })
  it('Signal', () => {
    expect(Props.Signal(signal())).toBe(true)
    expect(Props.Signal({})).toBe(false)
  })
  it('throws on unknown type', () => {
    expect(() => Props.unknown).toThrow('Props.unknown is not a valid prop type')
  })
})

// ─── instanceOf ───────────────────────────────────────────────────────────────

describe('Props.instanceOf', () => {
  class Foo {}
  class Bar {}

  it('passes when value is an instance of the class', () => {
    expect(() => validate({ x: new Foo() }, { x: Props.instanceOf(Foo) }, 'C')).not.toThrow()
  })

  it('warns when value is not an instance of the class', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    validate({ x: new Bar() }, { x: Props.instanceOf(Foo) }, 'C')
    expect(warn.mock.calls[0][0]).toBe('<C x={instanceOf(Foo)} /> is {object}')
    warn.mockRestore()
  })
})

// ─── arrayOf ──────────────────────────────────────────────────────────────────

describe('Props.arrayOf', () => {
  it('passes when every item matches the test', () => {
    expect(() => validate({ x: [1, 2, 3] }, { x: Props.arrayOf(Props.number) }, 'C')).not.toThrow()
  })

  it('passes for an empty array', () => {
    expect(() => validate({ x: [] }, { x: Props.arrayOf(Props.number) }, 'C')).not.toThrow()
  })

  it('passes when every item matches a union of tests', () => {
    expect(() => validate({ x: [1, 'a'] }, { x: Props.arrayOf([Props.number, Props.string]) }, 'C')).not.toThrow()
  })

  it('warns when some item does not match', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    validate({ x: [1, 'a'] }, { x: Props.arrayOf(Props.number) }, 'C')
    expect(warn.mock.calls[0][0]).toBe('<C x={arrayOf(number)} /> is {array}')
    warn.mockRestore()
  })

  it('warns when value is not an array', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    validate({ x: 'nope' }, { x: Props.arrayOf(Props.number) }, 'C')
    expect(warn.mock.calls[0][0]).toBe('<C x={arrayOf(number)} /> is {string}')
    warn.mockRestore()
  })
})

// ─── schema ───────────────────────────────────────────────────────────────────

describe('Props.schema', () => {
  it('passes when object matches the schema', () => {
    expect(() => validate({ point: { x: 1, y: 2 } }, { point: Props.schema({ x: Props.number, y: Props.number }) }, 'C')).not.toThrow()
  })

  it('passes when a schema key matches a union of tests', () => {
    expect(() => validate({ point: { x: 1, y: 'a' } }, { point: Props.schema({ x: Props.number, y: [Props.number, Props.string] }) }, 'C')).not.toThrow()
  })

  it('warns when a schema key does not match', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    validate({ point: { x: 1, y: 'oops' } }, { point: Props.schema({ x: Props.number, y: Props.number }) }, 'C')
    expect(warn.mock.calls[0][0]).toBe('<C point={schema(x,y)} /> is {object}')
    warn.mockRestore()
  })

  it('warns when value is not an object', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    validate({ point: 'nope' }, { point: Props.schema({ x: Props.number }) }, 'C')
    expect(warn.mock.calls[0][0]).toBe('<C point={schema(x)} /> is {string}')
    warn.mockRestore()
  })

  it('warns when value is an array', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    validate({ point: [1, 2] }, { point: Props.schema({ x: Props.number }) }, 'C')
    expect(warn.mock.calls[0][0]).toBe('<C point={schema(x)} /> is {array}')
    warn.mockRestore()
  })
})

// ─── validate — optional props ───────────────────────────────────────────────

describe('validate optional props', () => {
  it('passes when value matches type', () => {
    expect(() => validate({ size: 42 }, { size: Props.number }, 'C')).not.toThrow()
  })

  it('passes when optional value is absent', () => {
    expect(() => validate({}, { size: Props.number }, 'C')).not.toThrow()
  })

  it('passes when optional value is null', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => validate({ size: null }, { size: Props.number }, 'C')).not.toThrow()
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('warns when value does not match type', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    validate({ size: 'xl' }, { size: Props.number }, 'C')
    expect(warn.mock.calls[0][0]).toBe('<C size={number} /> is {string}')
    warn.mockRestore()
  })

  it('warns with union type label', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    validate({ size: true }, { size: [Props.number, Props.string] }, 'C')
    expect(warn.mock.calls[0][0]).toBe('<C size={number|string} /> is {boolean}')
    warn.mockRestore()
  })
})

// ─── validate — required props ───────────────────────────────────────────────

describe('validate required props', () => {
  it('passes when required value is present and matches', () => {
    expect(() => validate({ size: 42 }, { size: Props.required(Props.number) }, 'C')).not.toThrow()
  })

  it('throws when required value is absent', () => {
    expect(() => validate({}, { size: Props.required(Props.number) }, 'C'))
      .toThrow('<C size={number} /> is required')
  })

  it('throws when required value is null', () => {
    expect(() => validate({ size: null }, { size: Props.required(Props.number) }, 'C'))
      .toThrow('<C size={number} /> is required')
  })

  it('throws when required value has wrong type', () => {
    expect(() => validate({ size: 'xl' }, { size: Props.required(Props.number) }, 'C'))
      .toThrow('must')
  })

  it('throws with required union label when absent', () => {
    expect(() => validate({}, { size: Props.required([Props.number, Props.string]) }, 'C'))
      .toThrow('is required')
  })

  it('throws with required union label when invalid', () => {
    expect(() => validate({ size: true }, { size: Props.required([Props.number, Props.string]) }, 'C'))
      .toThrow('must')
  })
})

// ─── validate — enum props ────────────────────────────────────────────────────

describe('validate union with enum', () => {
  it('passes when value matches enum in union', () => {
    expect(() => validate({ x: 'start' }, { x: [Props.enum('start', 'proportional'), Props.number] }, 'C')).not.toThrow()
  })

  it('passes when value matches type in union', () => {
    expect(() => validate({ x: 42 }, { x: [Props.enum('start', 'proportional'), Props.number] }, 'C')).not.toThrow()
  })

  it('warns when value matches neither', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    validate({ x: 'other' }, { x: [Props.enum('start', 'proportional'), Props.number] }, 'C')
    expect(warn.mock.calls[0][0]).toContain('enum("start"|"proportional")|number')
    warn.mockRestore()
  })
})

describe('validate enum props', () => {
  it('passes when value is in the enum', () => {
    expect(() => validate({ foo: 'a' }, { foo: Props.enum('a', 42, true) }, 'C')).not.toThrow()
    expect(() => validate({ foo: 42 }, { foo: Props.enum('a', 42, true) }, 'C')).not.toThrow()
    expect(() => validate({ foo: true }, { foo: Props.enum('a', 42, true) }, 'C')).not.toThrow()
  })

  it('passes when value is absent (optional)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => validate({}, { foo: Props.enum('a', 42, true) }, 'C')).not.toThrow()
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('warns when value is not in the enum', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    validate({ foo: 'b' }, { foo: Props.enum('a', 42, true) }, 'C')
    expect(warn.mock.calls[0][0]).toContain('enum("a"|42|true)')
    warn.mockRestore()
  })

  it('throws when required and absent', () => {
    expect(() => validate({}, { foo: Props.required(Props.enum('a', 42, true)) }, 'C'))
      .toThrow('<C foo={enum("a"|42|true)} /> is required')
  })

  it('throws when required and value is not in the enum', () => {
    expect(() => validate({ foo: 'b' }, { foo: Props.required(Props.enum('a', 42, true)) }, 'C'))
      .toThrow('must be {enum("a"|42|true)}')
  })
})
