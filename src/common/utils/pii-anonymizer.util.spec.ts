import { PiiAnonymizerUtil } from './pii-anonymizer.util';

describe('PiiAnonymizerUtil', () => {
  it('anonymizes names to Borrower-XXXX pattern', () => {
    const anonymized = PiiAnonymizerUtil.anonymizeName('John Doe');
    expect(anonymized).toMatch(/^Borrower-[A-F0-9]{4}$/);
  });

  it('strips PII keys before LLM calls', () => {
    const sanitized = PiiAnonymizerUtil.stripPiiForLlm({
      name: 'Jane',
      taxId: '123-45-6789',
      finalRate: 11.5,
      emi: 15000,
    });

    expect(sanitized).toEqual({
      finalRate: 11.5,
      emi: 15000,
    });
  });

  it('hashes tax identifiers deterministically with provided salt', () => {
    const hash = PiiAnonymizerUtil.hashTaxIdSync('123-45-6789', 'testsalt');
    expect(hash).toContain('testsalt:');
  });
});
