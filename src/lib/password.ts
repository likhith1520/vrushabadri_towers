import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;
const MAX_PASSWORD_LENGTH = 128;

/**
 * Hash a plaintext password using bcrypt with an explicit generated salt.
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  if (plainPassword.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`Password must not exceed ${MAX_PASSWORD_LENGTH} characters.`);
  }
  const salt = await bcrypt.genSalt(SALT_ROUNDS);
  return bcrypt.hash(plainPassword, salt);
}

/**
 * Verify a plaintext password against a stored bcrypt hash.
 */
export async function verifyPassword(plainPassword: string, hash: string): Promise<boolean> {
  if (!plainPassword || plainPassword.length > MAX_PASSWORD_LENGTH) {
    return false;
  }
  return bcrypt.compare(plainPassword, hash);
}
