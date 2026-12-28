import { KEEP_MS, ToolCallsCleaner } from './tool-calls.cleaner';
import { ToolCallsRepository } from './tool-calls.repository';

describe('ToolCallsCleaner', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('cleans up when the API starts, and every hour after that', () => {
    const deleteBefore = jest.fn().mockResolvedValue(0);
    const cleaner = new ToolCallsCleaner({
      deleteBefore,
    } as unknown as ToolCallsRepository);

    cleaner.onModuleInit();
    expect(deleteBefore).toHaveBeenCalledTimes(1);
    expect(deleteBefore).toHaveBeenCalledWith(new Date(Date.now() - KEEP_MS));

    jest.advanceTimersByTime(60 * 60 * 1000);
    expect(deleteBefore).toHaveBeenCalledTimes(2);

    cleaner.onModuleDestroy();
    jest.advanceTimersByTime(60 * 60 * 1000);
    expect(deleteBefore).toHaveBeenCalledTimes(2);
  });
});
