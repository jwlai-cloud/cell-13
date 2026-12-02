import { describe, expect, it } from 'vitest';
import { normaliseRange, rangeCells } from '../../../src/evaluator/range';

describe('normaliseRange', () => {
  it('keeps a row range that is already in order', () => {
    expect(normaliseRange('A1', 'C1')).toEqual({ from: 'A1', to: 'C1' });
  });

  it('puts a reversed row range left to right', () => {
    expect(normaliseRange('C1', 'A1')).toEqual({ from: 'A1', to: 'C1' });
  });

  it('puts a reversed column range top to bottom', () => {
    expect(normaliseRange('B4', 'B2')).toEqual({ from: 'B2', to: 'B4' });
  });

  it('accepts a single-Cell range', () => {
    expect(normaliseRange('A1', 'A1')).toEqual({ from: 'A1', to: 'A1' });
  });

  it('returns null for a block that spans rows and columns', () => {
    expect(normaliseRange('A1', 'B2')).toBeNull();
  });

  it('returns null for text that is not an address', () => {
    expect(normaliseRange('', 'A1')).toBeNull();
    expect(normaliseRange('A1', '7')).toBeNull();
    expect(normaliseRange('A0', 'A1')).toBeNull();
  });
});

describe('rangeCells', () => {
  it('lists a row range left to right', () => {
    expect(rangeCells('A1', 'C1')).toEqual(['A1', 'B1', 'C1']);
  });

  it('lists a column range top to bottom', () => {
    expect(rangeCells('B2', 'B4')).toEqual(['B2', 'B3', 'B4']);
  });

  it('lists one Cell for a single-Cell range', () => {
    expect(rangeCells('D3', 'D3')).toEqual(['D3']);
  });

  it('returns six Cells for a full row of a 6 by 6 Grid', () => {
    expect(rangeCells('A6', 'F6')).toHaveLength(6);
  });

  it('returns an empty list for a block or a bad address', () => {
    expect(rangeCells('A1', 'B2')).toEqual([]);
    expect(rangeCells('x', 'A1')).toEqual([]);
  });
});
