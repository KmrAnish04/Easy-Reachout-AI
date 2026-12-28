import { Injectable } from '@nestjs/common';
import { hash, verify, Algorithm } from '@node-rs/argon2';
import { randomUUID } from 'crypto';

@Injectable()
export class PasswordService {
  /** Matches no password. Checked when there is no real hash to check. */
  private readonly decoyHash = this.hashPassword(randomUUID());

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
   * Without a hash (no such user) it returns false, but takes just as long
   */
  async verifyPassword(
    password: string,
    hash: string | null,
  ): Promise<boolean> {
    try {
      const matches = await verify(hash ?? (await this.decoyHash), password);
      return hash !== null && matches;
    } catch (error) {
      // Invalid hash format or other errors should return false
      return false;
    }
  }
}
