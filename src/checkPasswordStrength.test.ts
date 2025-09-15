import { describe, it, expect } from 'vitest';
import { checkPasswordStrength } from './checkPasswordStrength';

describe('checkPasswordStrength', () => {
  it('returns "too short" for passwords shorter than 6', () => {
    expect(checkPasswordStrength('')).toBe('too short');
    expect(checkPasswordStrength('aB3')).toBe('too short');
    expect(checkPasswordStrength('abcde')).toBe('too short');
  });

  it('returns "weak" when missing at least one of upper/lower/digit', () => {
    expect(checkPasswordStrength('abcdef')).toBe('weak');     // no upper, no digit
    expect(checkPasswordStrength('ABCDEF')).toBe('weak');     // no lower, no digit
    expect(checkPasswordStrength('123456')).toBe('weak');     // no upper, no lower
    expect(checkPasswordStrength('abc123')).toBe('weak');     // no upper
    expect(checkPasswordStrength('ABC123')).toBe('weak');     // no lower
    expect(checkPasswordStrength('Abcdef')).toBe('weak');     // no digit
  });

  it('returns "medium" when has upper/lower/digit and length is 6–9', () => {
    expect(checkPasswordStrength('Abc123')).toBe('medium');   // length 6
    expect(checkPasswordStrength('Abcd1234')).toBe('medium'); // length 8
    expect(checkPasswordStrength('Abcde1234')).toBe('medium'); // length 9
  });

  it('returns "strong" when has upper/lower/digit and length >= 10', () => {
    expect(checkPasswordStrength('Abcdef1234')).toBe('strong'); // length 10
    expect(checkPasswordStrength('StrongPass123')).toBe('strong');
  });
});
