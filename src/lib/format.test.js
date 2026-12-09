import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client.js';
import { errorMessage, formatCount } from './format.js';

describe('formatCount', () => {
  it('shows nothing for zero (and below)', () => {
    expect(formatCount(0)).toBe('');
    expect(formatCount(-1)).toBe('');
  });

  it('shows small numbers as they are', () => {
    expect(formatCount(7)).toBe('7');
    expect(formatCount(999)).toBe('999');
  });

  it('shortens large numbers to one decimal', () => {
    // The suffix depends on the locale ("1.2K", "1,2 k"...), so only the digits are checked.
    expect(formatCount(1234)).toMatch(/^1[.,]2\s?\S+$/);
  });
});

describe('errorMessage', () => {
  it("uses the server's message", () => {
    expect(errorMessage(new ApiError(404, { error: 'Post not found' }))).toBe('Post not found');
  });

  it('adds the first validation issue', () => {
    const err = new ApiError(400, {
      error: 'Validation failed',
      issues: [{ message: 'Too long' }, { message: 'Ignored' }],
    });
    expect(errorMessage(err)).toBe('Validation failed: Too long');
  });

  it('works for plain errors and nothing at all', () => {
    expect(errorMessage(new Error('Network down'))).toBe('Network down');
    expect(errorMessage(undefined)).toBe('Something went wrong');
  });
});
