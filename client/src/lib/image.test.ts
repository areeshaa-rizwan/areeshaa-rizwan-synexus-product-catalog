import { describe, expect, it } from 'vitest';
import { getResponsiveImageUrl, getResponsiveSrcSet } from './image';

describe('responsive Cloudinary image helper', () => {
  it('adds f_auto,q_auto,w_N,c_limit for Cloudinary URLs', () => {
    const raw = 'https://res.cloudinary.com/demo/image/upload/v123/folder/sample.jpg';
    expect(getResponsiveImageUrl(raw, 800)).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_800,c_limit/v123/folder/sample.jpg'
    );
    const srcSet = getResponsiveSrcSet(raw);
    expect(srcSet).toContain('w_400');
    expect(srcSet).toContain('w_800');
    expect(srcSet).toContain('w_1200');
  });

  it('leaves local seed image paths untouched', () => {
    const local = '/images/catalog/erp-suite.jpg';
    expect(getResponsiveImageUrl(local, 800)).toBe(local);
    expect(getResponsiveSrcSet(local)).toBeUndefined();
  });
});
