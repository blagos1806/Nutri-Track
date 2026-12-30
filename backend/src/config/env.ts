import dotenv from 'dotenv';
import path from 'path';

const sourceDirectory =
  typeof __dirname === 'string' ? __dirname : process.cwd();

dotenv.config({ path: path.join(sourceDirectory, '../../.env') });

export function getRequiredJwtSecret(
  environment: NodeJS.ProcessEnv = process.env
): string {
  const secret = environment.JWT_SECRET?.trim();

  if (!secret) {
    throw new Error('JWT_SECRET is required');
  }

  if (Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes');
  }

  return secret;
}

export const JWT_SECRET = getRequiredJwtSecret();
