import { computeCostMicroUsd, readUsage } from './call-cost';

const price = {
  inputMicroUsdPerMTok: 2_000_000,
  outputMicroUsdPerMTok: 10_000_000,
  cachedInputMicroUsdPerMTok: 100_000,
};
const usage = (
  inputTokens: number,
  outputTokens: number,
  cachedInputTokens = 0,
) => ({ inputTokens, outputTokens, cachedInputTokens });

describe('computeCostMicroUsd', () => {
  it('adds up input and output', () => {
    expect(computeCostMicroUsd(usage(1_000_000, 0), price)).toBe(2_000_000);
    expect(computeCostMicroUsd(usage(1000, 500), price)).toBe(7000);
  });

  it('charges cached tokens at their own rate, and only once', () => {
    expect(computeCostMicroUsd(usage(1000, 0, 1000), price)).toBe(100);
    expect(computeCostMicroUsd(usage(1000, 0, 400), price)).toBe(1240);
  });

  it('rounds up, but only when there is a remainder', () => {
    const cheap = { ...price, inputMicroUsdPerMTok: 100_000 };
    expect(computeCostMicroUsd(usage(10, 0), cheap)).toBe(1);
    expect(computeCostMicroUsd(usage(1, 0), cheap)).toBe(1);
    expect(computeCostMicroUsd(usage(11, 0), cheap)).toBe(2);
    expect(computeCostMicroUsd(usage(0, 0), cheap)).toBe(0);
  });

  it('stays exact for huge calls', () => {
    expect(computeCostMicroUsd(usage(2_000_000_001, 0), price)).toBe(
      4_000_000_002,
    );
  });
});

describe('readUsage', () => {
  const metadata = (input: number, output: number, total: number, hit = 0) => ({
    input_tokens: input,
    output_tokens: output,
    total_tokens: total,
    input_token_details: { cache_read: hit },
  });

  it('reads the counts', () => {
    expect(readUsage(metadata(10, 5, 15, 4))).toEqual(usage(10, 5, 4));
  });

  it("counts thinking tokens that are only in Google's total", () => {
    expect(readUsage(metadata(10, 5, 35))).toEqual(usage(10, 25));
  });

  it('ignores missing and impossible counts', () => {
    expect(readUsage(undefined)).toBeNull();
    expect(readUsage({} as any)).toBeNull();
    expect(readUsage(metadata(-1, 5, 4))).toBeNull();
    expect(readUsage(metadata(1.5, 5, 7))).toBeNull();
    expect(readUsage(metadata(10, 5, 15, 11))).toBeNull();
    expect(readUsage(metadata(1e12, 5, 1e12))).toBeNull();
  });
});
