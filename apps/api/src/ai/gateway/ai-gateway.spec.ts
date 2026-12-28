import { Logger } from '@nestjs/common';
import { AiAdapter } from '@prisma/client';
import { z } from 'zod';
import { ProviderFetch } from '../adapters/provider-fetch';
import { UnsafeUrlError } from '../credentials/safe-url';
import { KeyVaultService } from '../crypto/key-vault.service';
import { AiLimitsService } from '../limits/ai-limits.service';
import { AiRequestsRepository } from '../requests/ai-requests.repository';
import { AiResolver } from '../resolver/ai-resolver';
import { AiGateway } from './ai-gateway';

const wait = jest.fn();
jest.mock('timers/promises', () => ({
  setTimeout: (ms: number) => Promise.resolve(wait(ms)),
}));

const API_KEY = 'secret-key-of-the-user';
const SECRET_PROMPT = 'my private resume';

const json = (body: object, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

/** What each provider sends back for the same answer and token counts. */
const answers: Record<AiAdapter, (text: string) => object> = {
  OPENAI: (content) => ({
    choices: [
      {
        index: 0,
        finish_reason: 'stop',
        message: { role: 'assistant', content },
      },
    ],
    usage: {
      prompt_tokens: 1000,
      completion_tokens: 50,
      total_tokens: 1050,
      prompt_tokens_details: { cached_tokens: 400 },
    },
  }),
  OPENAI_COMPATIBLE: (content) => answers.OPENAI(content),
  ANTHROPIC: (text) => ({
    type: 'message',
    role: 'assistant',
    content: [{ type: 'text', text }],
    stop_reason: 'end_turn',
    usage: {
      input_tokens: 600,
      cache_read_input_tokens: 400,
      output_tokens: 50,
    },
  }),
  GOOGLE: (text) => ({
    candidates: [
      { content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' },
    ],
    usageMetadata: {
      promptTokenCount: 1000,
      cachedContentTokenCount: 400,
      candidatesTokenCount: 20,
      thoughtsTokenCount: 30,
      totalTokenCount: 1050,
    },
  }),
};
const ADAPTERS = Object.keys(answers) as AiAdapter[];

describe('AiGateway', () => {
  let adapter: AiAdapter;
  let entry: object | null;
  let payer: 'USER' | 'PLATFORM';
  let rows: any[];
  let logs: string;

  const provider = jest.fn<Promise<Response>, [unknown, RequestInit]>();
  const resolve = jest.fn(async (..._args: any[]) => ({
    credential: {
      id: 'key',
      baseUrl: null,
      encryptedKey: 'x',
      iv: 'x',
      authTag: 'x',
      keyVersion: 1,
    },
    provider: { id: 'p', adapter, defaultBaseUrl: 'https://p.example/v1' },
    model: { name: 'model-name', entry },
    payer,
  }));
  const hasBudgetLeft = jest.fn(async () => true);
  const requests = {
    start: jest.fn(async (data: object) => {
      rows.push({ ...data, status: 'PENDING' });
      return String(rows.length - 1);
    }),
    finish: jest.fn(async (id: string, data: object, _charge?: object) => {
      Object.assign(rows[Number(id)], data);
    }),
  };
  const gateway = new AiGateway(
    { resolve } as unknown as AiResolver,
    { hasBudgetLeft } as unknown as AiLimitsService,
    { decrypt: () => API_KEY } as unknown as KeyVaultService,
    requests as unknown as AiRequestsRepository,
    { fetch: provider } as unknown as ProviderFetch,
  );

  const call = {
    userId: 'user',
    purpose: 'test',
    tier: 'FAST' as const,
    messages: [['user', SECRET_PROMPT] as [string, string]],
  };
  const schema = z.object({ title: z.string() });
  const errorOf = (promise: Promise<unknown>) =>
    promise.then(
      () => 'no error',
      (error) => error.errorType ?? error,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    provider.mockReset();
    adapter = 'OPENAI';
    payer = 'USER';
    rows = [];
    logs = '';
    entry = {
      id: 'model',
      maxOutputTokens: 128_000,
      price: {
        id: 'price',
        inputMicroUsdPerMTok: 1_000_000,
        outputMicroUsdPerMTok: 10_000_000,
        cachedInputMicroUsdPerMTok: 100_000,
      },
    };
    // Google's SDK uses the global fetch.
    jest
      .spyOn(global, 'fetch')
      .mockImplementation((url, init) => provider(url, init!));
    for (const level of ['warn', 'error'] as const) {
      jest.spyOn(Logger.prototype, level).mockImplementation((...args) => {
        logs += args.join(' ');
      });
    }
  });
  afterEach(() => jest.restoreAllMocks());

  describe.each(ADAPTERS)('with %s', (name) => {
    beforeEach(() => {
      adapter = name;
    });

    it('returns the text and records tokens and cost', async () => {
      provider.mockImplementation(async () => json(answers[name]('ok')));

      expect(await gateway.invoke(call)).toBe('ok');

      expect(rows).toEqual([
        {
          userId: 'user',
          credentialId: 'key',
          payer: 'USER',
          providerId: 'p',
          modelId: 'model',
          customModelName: null,
          purpose: 'test',
          attempt: 1,
          startedAt: expect.any(Date),
          status: 'SUCCEEDED',
          errorType: null,
          httpStatus: 200,
          inputTokens: 1000,
          outputTokens: 50,
          cachedInputTokens: 400,
          costMicroUsd: 600 + 40 + 500,
          priceId: 'price',
          latencyMs: expect.any(Number),
          finishedAt: expect.any(Date),
        },
      ]);
    });

    it('limits the output, to less if the model or call says so', async () => {
      provider.mockImplementation(async () => json(answers[name]('ok')));
      await gateway.invoke(call);
      entry = { ...entry, maxOutputTokens: 8000 };
      await gateway.invoke(call);
      await gateway.invoke({ ...call, maxOutputTokens: 500 });

      const limits = provider.mock.calls.map(
        ([, init]) => /max\w*tokens"?:(\d+)/i.exec(String(init.body))?.[1],
      );
      expect(limits).toEqual(['16000', '8000', '500']);
    });

    it('returns an answer that follows the schema', async () => {
      provider.mockImplementation(async () =>
        json(answers[name]('{"title":"Engineer"}')),
      );
      expect(await gateway.invoke({ ...call, schema })).toEqual({
        title: 'Engineer',
      });
      expect(provider.mock.calls[0][1].body).toContain('"title"');
      expect(resolve.mock.calls[0][1].needs).toEqual(['structuredOutput']);
    });

    it('records the tokens of an answer that does not', async () => {
      provider.mockImplementation(async () => json(answers[name]('{"x":1}')));
      expect(await errorOf(gateway.invoke({ ...call, schema }))).toBe(
        'BAD_OUTPUT',
      );
      expect(rows).toEqual([
        expect.objectContaining({ status: 'FAILED', costMicroUsd: 1140 }),
      ]);
    });

    it.each([
      [401, 'AUTH', 1],
      [403, 'AUTH', 1],
      [400, 'BAD_REQUEST', 1],
      [429, 'RATE_LIMIT', 3],
      [500, 'PROVIDER_ERROR', 1],
    ])('sorts HTTP %i as %s, in %i attempts', async (status, type, tries) => {
      provider.mockImplementation(async () =>
        json({ error: { message: `no: ${API_KEY}` } }, status),
      );
      expect(await errorOf(gateway.invoke(call))).toBe(type);
      expect(provider).toHaveBeenCalledTimes(tries);
      expect(rows.map((r) => [r.attempt, r.errorType, r.httpStatus])).toEqual(
        Array.from({ length: tries }, (_, i) => [i + 1, type, status]),
      );
      expect(logs).toContain(type);
      expect(logs).not.toContain(API_KEY);
    });

    it('sorts a failed connection as PROVIDER_ERROR', async () => {
      provider.mockRejectedValue(new TypeError('fetch failed'));
      expect(await errorOf(gateway.invoke(call))).toBe('PROVIDER_ERROR');
      expect(rows[0].httpStatus).toBeNull();
    });

    it('gives up on a call that takes too long, and retries', async () => {
      jest
        .spyOn(AbortSignal, 'timeout')
        .mockImplementation(() => AbortSignal.abort(new Error('too slow')));
      provider.mockImplementation(async () => json(answers[name]('late')));
      expect(await errorOf(gateway.invoke(call))).toBe('TIMEOUT');
      expect(rows.map((r) => r.errorType)).toEqual(Array(3).fill('TIMEOUT'));
    });
  });

  it('sees that a Google 400 can mean a bad key', async () => {
    adapter = 'GOOGLE';
    const details = [{ reason: 'API_KEY_INVALID' }];
    provider.mockImplementation(async () =>
      json({ error: { message: 'no', details } }, 400),
    );
    expect(await errorOf(gateway.invoke(call))).toBe('AUTH');
  });

  it('stops retrying once an attempt works', async () => {
    provider
      .mockImplementationOnce(async () => json({}, 429))
      .mockImplementation(async () => json(answers.OPENAI('ok')));

    expect(await gateway.invoke(call)).toBe('ok');

    expect(rows.map((r) => r.status)).toEqual(['FAILED', 'SUCCEEDED']);
    expect(wait).toHaveBeenCalledTimes(1);
  });

  it('waits longer before the second retry', async () => {
    provider.mockImplementation(async () => json({}, 429));
    await errorOf(gateway.invoke(call));
    const [first, second] = wait.mock.calls.map(([ms]) => ms);
    expect(wait).toHaveBeenCalledTimes(2);
    expect(first).toBeGreaterThanOrEqual(1000);
    expect(first).toBeLessThan(second);
  });

  it("records a custom endpoint's model by name, without a cost", async () => {
    adapter = 'OPENAI_COMPATIBLE';
    entry = null;
    provider.mockImplementation(async () => json(answers.OPENAI('ok')));
    await gateway.invoke(call);
    expect(provider.mock.calls[0][1].body).not.toMatch(/max\w*tokens/i);
    expect(rows[0]).toMatchObject({
      modelId: null,
      customModelName: 'model-name',
      inputTokens: 1000,
      costMicroUsd: null,
      priceId: null,
    });
  });

  it('reports an unsafe base URL as a bad request', async () => {
    provider.mockRejectedValue(new UnsafeUrlError('private'));
    expect(await errorOf(gateway.invoke(call))).toBe('BAD_REQUEST');
  });

  it.each([
    ['is not JSON', { finish_reason: 'stop', message: { content: 'Sure!' } }],
    ['is cut off', { finish_reason: 'length', message: { content: '{"t' } }],
  ])('rejects output that %s', async (_name, choice) => {
    provider.mockImplementation(async () => json({ choices: [choice] }));
    expect(await errorOf(gateway.invoke({ ...call, schema }))).toBe(
      'BAD_OUTPUT',
    );
  });

  it('rejects an empty answer', async () => {
    provider.mockImplementation(async () => json(answers.OPENAI('')));
    expect(await errorOf(gateway.invoke(call))).toBe('BAD_OUTPUT');
  });

  it('never logs or records the prompt or response', async () => {
    provider.mockImplementation(async () =>
      json(answers.OPENAI('{"x":"private answer"}')),
    );
    await errorOf(gateway.invoke({ ...call, schema }));
    const kept = logs + JSON.stringify(rows);
    expect(kept).not.toContain(SECRET_PROMPT);
    expect(kept).not.toContain('private answer');
  });

  it('still returns the answer when recording it fails', async () => {
    provider.mockImplementation(async () => json(answers.OPENAI('ok')));
    requests.finish.mockRejectedValueOnce(new Error('database down'));
    expect(await gateway.invoke(call)).toBe('ok');
    expect(logs).toContain('Could not record request 0');
  });

  describe("on the app's key", () => {
    beforeEach(() => {
      payer = 'PLATFORM';
    });
    const charges = () => requests.finish.mock.calls.map((args) => args[2]);
    const charge = {
      userId: 'user',
      period: new Date().toISOString().slice(0, 7),
      costMicroUsd: 1140,
    };

    it('charges the user, also for an unusable answer', async () => {
      provider.mockImplementation(async () => json(answers.OPENAI('{"x":1}')));
      await gateway.invoke(call);
      expect(await errorOf(gateway.invoke({ ...call, schema }))).toBe(
        'BAD_OUTPUT',
      );
      expect(charges()).toEqual([charge, charge]);
    });

    it('charges only the attempt that has token counts', async () => {
      provider
        .mockImplementationOnce(async () => json({}, 429))
        .mockImplementation(async () => json(answers.OPENAI('ok')));
      await gateway.invoke(call);
      expect(charges()).toEqual([undefined, charge]);
    });

    it('calls no provider for a user without budget', async () => {
      hasBudgetLeft.mockResolvedValueOnce(false);
      expect(await errorOf(gateway.invoke(call))).toBe('LIMIT_REACHED');
      expect(provider).not.toHaveBeenCalled();
      expect(rows).toEqual([]);
    });
  });

  it("neither checks nor charges a budget on the user's own key", async () => {
    provider.mockImplementation(async () => json(answers.OPENAI('ok')));
    await gateway.invoke(call);
    expect(hasBudgetLeft).not.toHaveBeenCalled();
    expect(requests.finish.mock.calls[0][2]).toBeUndefined();
  });

  it('calls no provider when nothing can be resolved', async () => {
    resolve.mockRejectedValueOnce(new Error('NO_KEY'));
    await expect(gateway.invoke(call)).rejects.toThrow('NO_KEY');
    expect(provider).not.toHaveBeenCalled();
    expect(rows).toEqual([]);
  });
});
