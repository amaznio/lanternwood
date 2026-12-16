import { describe, expect, it } from 'vitest'
import { formatChance, formatQuantity } from './format'

describe('formatChance', () => {
  it('shows a percentage with as many places as it needs', () => {
    expect(formatChance(600000)).toBe('60%')
    expect(formatChance(20000)).toBe('2%')
    expect(formatChance(15000)).toBe('1.5%')
    expect(formatChance(2500)).toBe('0.25%')
    expect(formatChance(5)).toBe('0.0005%')
  })
})

describe('formatQuantity', () => {
  it('is one number, or a range', () => {
    expect(formatQuantity(1, 1)).toBe('1')
    expect(formatQuantity(4, 6)).toBe('4\u20136')
  })
})
