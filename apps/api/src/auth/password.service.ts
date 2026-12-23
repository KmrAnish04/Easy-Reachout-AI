import { Injectable } from '@nestjs/common';
import { hash, verify, Algorithm } from '@node-rs/argon2';

@Injectable()
export class PasswordService {
  /**
   * Hash a plain text password using argon2id
   * Configuration: 64MB memory, 3 iterations
   */
  async hashPassword(password: string): Promise<string> {
    return hash(password, {
      algorithm: Algorithm.Argon2id,
      memoryCost: 2 ** 16, // 64 MB (2^16 KB)
      timeCost: 3, // 3 iterations
      parallelism: 1, // Single thread
    });
  }

  /**
   * Verify password against stored hash
   * Returns true if password matches, false otherwise
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    try {
      return await verify(hash, password);
    } catch (error) {
      // Invalid hash format or other errors should return false
      return false;
    }
  }
}
