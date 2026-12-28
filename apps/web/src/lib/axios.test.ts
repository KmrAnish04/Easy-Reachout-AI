import MockAdapter from 'axios-mock-adapter';
import { api } from './axios';
import { redirectToLogin } from './redirect';

jest.mock('./redirect');

describe('Axios Interceptor - Token Refresh', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
    jest.mocked(redirectToLogin).mockClear();
  });

  afterEach(() => {
    mock.restore();
  });

  it('should call /auth/refresh on 401 response and retry original request', async () => {
    // First request fails with 401
    mock.onGet('/protected').replyOnce(401);

    // Refresh succeeds
    mock.onPost('/auth/refresh').replyOnce(200);

    // Retry succeeds
    mock.onGet('/protected').replyOnce(200, { data: 'success' });

    const response = await api.get('/protected');

    expect(response.status).toBe(200);
    expect(response.data).toEqual({ data: 'success' });
    expect(mock.history.post.length).toBe(1);
    expect(mock.history.post[0].url).toBe('/auth/refresh');
    expect(mock.history.get.length).toBe(2); // Original + retry
  });

  it('should redirect to /login when refresh fails with 401', async () => {
    // First request fails with 401
    mock.onGet('/protected').replyOnce(401);

    // Refresh fails with 401
    mock.onPost('/auth/refresh').replyOnce(401);

    try {
      await api.get('/protected');
      fail('Should have thrown an error');
    } catch (error) {
      expect(redirectToLogin).toHaveBeenCalled();
    }
  });

  it('should prevent multiple simultaneous refresh requests', async () => {
    // Multiple requests fail with 401
    mock.onGet('/protected1').replyOnce(401);
    mock.onGet('/protected2').replyOnce(401);
    mock.onGet('/protected3').replyOnce(401);

    // Only one refresh call should be made
    mock.onPost('/auth/refresh').replyOnce(200);

    // All retries succeed
    mock.onGet('/protected1').replyOnce(200, { data: 'success1' });
    mock.onGet('/protected2').replyOnce(200, { data: 'success2' });
    mock.onGet('/protected3').replyOnce(200, { data: 'success3' });

    // Fire all requests simultaneously
    const promises = [
      api.get('/protected1'),
      api.get('/protected2'),
      api.get('/protected3'),
    ];

    const responses = await Promise.all(promises);

    expect(responses[0].data).toEqual({ data: 'success1' });
    expect(responses[1].data).toEqual({ data: 'success2' });
    expect(responses[2].data).toEqual({ data: 'success3' });

    // Should only have one refresh call
    expect(mock.history.post.length).toBe(1);
    expect(mock.history.post[0].url).toBe('/auth/refresh');
  });

  it('should not retry refresh endpoint itself on 401', async () => {
    mock.onPost('/auth/refresh').replyOnce(401);

    try {
      await api.post('/auth/refresh');
      fail('Should have thrown an error');
    } catch (error) {
      // Should NOT attempt to refresh again (infinite loop prevention)
      expect(mock.history.post.length).toBe(1);
    }
  });

  it('should renew the session when the sign-in check finds it expired', async () => {
    mock.onGet('/auth/me').replyOnce(401);
    mock.onPost('/auth/refresh').replyOnce(200);
    mock.onGet('/auth/me').replyOnce(200, { id: '1', email: 'a@example.com' });

    const response = await api.get('/auth/me');

    expect(response.data).toEqual({ id: '1', email: 'a@example.com' });
    expect(redirectToLogin).not.toHaveBeenCalled();
  });

  it('should not redirect when the sign-in check finds nobody signed in', async () => {
    mock.onGet('/auth/me').replyOnce(401);
    mock.onPost('/auth/refresh').replyOnce(401);

    await expect(api.get('/auth/me')).rejects.toThrow('401');

    expect(redirectToLogin).not.toHaveBeenCalled();
  });

  it('should fail every waiting request when the refresh fails', async () => {
    mock.onGet().reply(401);
    mock.onPost('/auth/refresh').reply(401);

    const results = await Promise.allSettled([
      api.get('/protected1'),
      api.get('/protected2'),
    ]);

    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
    expect(mock.history.post.length).toBe(1);
    expect(redirectToLogin).toHaveBeenCalled();
  });

  it.each(['/auth/login', '/auth/register'])(
    'should not refresh after a 401 from %s',
    async (url) => {
      mock.onPost(url).replyOnce(401);

      await expect(api.post(url)).rejects.toThrow('401');

      expect(mock.history.post.length).toBe(1);
      expect(redirectToLogin).not.toHaveBeenCalled();
    },
  );

  it('should pass through non-401 errors without refresh', async () => {
    mock.onGet('/protected').replyOnce(403, { message: 'Forbidden' });

    try {
      await api.get('/protected');
      fail('Should have thrown an error');
    } catch (error: any) {
      expect(error.response.status).toBe(403);
      expect(error.response.data.message).toBe('Forbidden');

      // Should NOT attempt refresh
      expect(mock.history.post.length).toBe(0);
      expect(redirectToLogin).not.toHaveBeenCalled();
    }
  });

  it('should use _retry flag to prevent infinite refresh loops', async () => {
    // First request fails
    mock.onGet('/protected').replyOnce(401);

    // Refresh succeeds
    mock.onPost('/auth/refresh').replyOnce(200);

    // Retry still fails with 401 (maybe token is still invalid)
    mock.onGet('/protected').replyOnce(401);

    try {
      await api.get('/protected');
      fail('Should have thrown an error');
    } catch (error: any) {
      // Should only refresh once due to _retry flag
      expect(mock.history.post.length).toBe(1);
      expect(error.response.status).toBe(401);
    }
  });

  it('should handle successful requests without triggering refresh', async () => {
    mock.onGet('/protected').replyOnce(200, { data: 'success' });

    const response = await api.get('/protected');

    expect(response.status).toBe(200);
    expect(response.data).toEqual({ data: 'success' });
    expect(mock.history.post.length).toBe(0); // No refresh call
  });
});
