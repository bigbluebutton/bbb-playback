import { getIndexBetween } from '@bigbluebutton/tldraw';
import { createTldrawCursorShape } from './tldraw';

describe('createTldrawCursorShape', () => {
  const { index } = createTldrawCursorShape(10, 20, '1');

  it('stays above the whiteboard shapes', () => {
    ['a1', 'aH', 'a3V', 'azzzz', 'b00', 'c000'].forEach((shapeIndex) => {
      expect(index > shapeIndex).toBe(true);
    });
  });

  it('can be placed after a shape, as tldraw does for bound arrows', () => {
    expect(() => getIndexBetween('aH', index)).not.toThrow();
  });
});
