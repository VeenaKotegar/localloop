import { hashPin, verifyPin } from './password.util';

describe('password.util', () => {
  it('hashes and verifies a PIN securely with per-user salt', () => {
    const h1 = hashPin('1234');
    const h2 = hashPin('1234');

    expect(h1).not.toBe(h2);
    expect(verifyPin('1234', h1)).toBe(true);
    expect(verifyPin('9999', h1)).toBe(false);
    expect(verifyPin('1234', 'malformed')).toBe(false);
  });
});
