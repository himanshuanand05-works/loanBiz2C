import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';

export class PiiAnonymizerUtil {
  private static readonly SALT_ROUNDS = 10;

  static anonymizeName(name: string): string {
    const suffix = randomBytes(2).toString('hex').toUpperCase();
    return `Borrower-${suffix}`;
  }

  static async hashTaxId(taxId: string): Promise<string> {
    return bcrypt.hash(taxId, this.SALT_ROUNDS);
  }

  static hashTaxIdSync(taxId: string, salt?: string): string {
    const effectiveSalt = salt ?? randomBytes(16).toString('hex');
    const hash = createHash('sha256')
      .update(`${effectiveSalt}:${taxId}`)
      .digest('hex');
    return `${effectiveSalt}:${hash}`;
  }

  static stripPiiForLlm<T extends Record<string, unknown>>(payload: T): T {
    const sanitized = { ...payload };
    const piiKeys = [
      'name',
      'fullName',
      'taxId',
      'taxIdHash',
      'anonymizedName',
      'email',
      'phone',
      'address',
      'ssn',
    ];
    for (const key of piiKeys) {
      if (key in sanitized) {
        delete sanitized[key];
      }
    }
    return sanitized;
  }
}
