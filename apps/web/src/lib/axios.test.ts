import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { api } from './axios';

// Mock window.location
delete (window as any).location;
(window as any).location = { href: '' };

describe('Axios Interceptor - Token Refresh', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
    (window as any).location.href = '';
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
      expect((window as any).location.href).toBe('/login');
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
      expect((window as any).location.href).toBe('/login');
    }
  });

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
      expect((window as any).location.href).toBe('');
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
