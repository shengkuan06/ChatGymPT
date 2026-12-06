import { describe, expect, test } from 'vitest';
import { setPm, shiftTime, to12h } from './time';

describe('time stepper helpers', () => {
  test('shiftTime wraps around midnight both ways', () => {
    expect(shiftTime('23:50', 15)).toBe('00:05');
    expect(shiftTime('00:05', -15)).toBe('23:50');
    expect(shiftTime('08:30', 15)).toBe('08:45');
  });
  test('setPm moves by 12 h only when the half changes', () => {
    expect(setPm('08:30', true)).toBe('20:30');
    expect(setPm('20:30', true)).toBe('20:30');
    expect(setPm('12:15', false)).toBe('00:15');
  });
  test('to12h shows 12 for noon and midnight', () => {
    expect(to12h('00:05')).toEqual({ hh: '12', mm: '05', pm: false });
    expect(to12h('12:00')).toEqual({ hh: '12', mm: '00', pm: true });
    expect(to12h('20:30')).toEqual({ hh: '08', mm: '30', pm: true });
  });
});
