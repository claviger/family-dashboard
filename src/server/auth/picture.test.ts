import { describe, expect, it } from 'vitest';
import { pictureUrlOf } from './picture.js';

describe('pictureUrlOf', () => {
  it("keeps an https URL on Google's image hosts", () => {
    for (const url of ['https://lh3.googleusercontent.com/a/abc=s96-c', 'https://lh5.googleusercontent.com/a-/x/photo.jpg']) expect(pictureUrlOf(url)).toBe(url);
  });

  it('is null for anything else, so a bad claim is only a missing photo', () => {
    for (const bad of [
      undefined, null, 42, {}, '', 'not a url',
      'http://lh3.googleusercontent.com/a/abc',
      'https://googleusercontent.com.evil.example/a',
      'https://evilgoogleusercontent.com/a',
      'https://evil.example/?u=lh3.googleusercontent.com',
      'https://user:pass@lh3.googleusercontent.com/a',
      'https://lh3.googleusercontent.com:8443/a',
      'javascript:alert(1)',
      'data:image/png;base64,AAAA',
      `https://lh3.googleusercontent.com/${'a'.repeat(2048)}`,
    ]) expect(pictureUrlOf(bad), String(bad).slice(0, 60)).toBeNull();
  });
});
