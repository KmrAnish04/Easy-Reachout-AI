import MockAdapter from 'axios-mock-adapter';
import { api } from '@/lib/axios';
import { saveHighlights, type HighlightRow } from './save-highlights';

describe('saveHighlights', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(api);
  });
  afterEach(() => mock.restore());

  const path = '/profile/experience/job/highlights';
  const save = (
    saved: { id: string; text: string }[],
    rows: Omit<HighlightRow, 'key'>[],
  ) => {
    const withKeys = rows.map((row, key) => ({ ...row, key }));
    return {
      rows: withKeys,
      run: () => saveHighlights('experience', 'job', saved, withKeys),
    };
  };
  const requests = () =>
    Object.values(mock.history)
      .flat()
      .map(({ method, url, data }) => [
        method,
        url?.replace(path, ''),
        data && (JSON.parse(data as string) as unknown),
      ]);

  it('sends nothing when nothing changed', async () => {
    await save(
      [{ id: 'a', text: 'A' }],
      [{ id: 'a', text: 'A' }, { text: '  ' }],
    ).run();
    expect(requests()).toEqual([]);
  });

  it('deletes, edits, adds and then orders', async () => {
    mock.onDelete().reply(204);
    mock.onPatch().reply(200, {});
    mock.onPost().reply(201, { id: 'n', text: 'New' });

    await save(
      [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
        { id: 'c', text: 'C' },
      ],
      [{ text: 'New' }, { id: 'c', text: 'C' }, { id: 'b', text: 'B2' }],
    ).run();

    expect(requests()).toEqual(
      expect.arrayContaining([
        ['delete', '/a', undefined],
        ['post', '', { text: 'New' }],
        ['patch', '/b', { text: 'B2' }],
        ['patch', '/n/position', { position: 0 }],
        ['patch', '/c/position', { position: 1 }],
      ]),
    );
    expect(requests()).toHaveLength(5);
  });

  it('adds nothing twice when it is tried again after a failure', async () => {
    mock.onPost().replyOnce(201, { id: 'one', text: 'One' });
    mock.onPost().replyOnce(500);
    mock.onPost().replyOnce(201, { id: 'two', text: 'Two' });
    const { run } = save([], [{ text: 'One' }, { text: 'Two' }]);

    await expect(run()).rejects.toThrow();
    await run();

    expect(mock.history.post.map(({ data }) => data as string)).toEqual(
      ['One', 'Two', 'Two'].map((text) => JSON.stringify({ text })),
    );
  });

  it('goes on when a highlight is already gone', async () => {
    mock.onDelete().reply(404);
    await expect(save([{ id: 'a', text: 'A' }], []).run()).resolves.toBe(
      undefined,
    );
  });
});
