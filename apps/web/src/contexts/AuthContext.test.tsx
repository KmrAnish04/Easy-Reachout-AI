import { renderHook, act, waitFor } from '@testing-library/react';
import { useAuth, AuthProvider } from './AuthContext';
import { api } from '@/lib/axios';
import { ReactNode } from 'react';

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
  }),
}));

// Mock axios instance
jest.mock('@/lib/axios', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

const mockedApi = api as jest.Mocked<typeof api>;

describe('AuthContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthProvider>{children}</AuthProvider>
  );

  it('should initialize with null user and check authentication on mount', async () => {
    mockedApi.get.mockRejectedValue(new Error('Not authenticated'));

    const { result } = renderHook(() => useAuth(), { wrapper });

    // Initially loading should be true
    expect(result.current.isLoading).toBe(true);
    expect(result.current.user).toBe(null);
    expect(result.current.isAuthenticated).toBe(false);

    // Wait for checkAuth to complete
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toBe(null);
    expect(result.current.isAuthenticated).toBe(false);
    expect(mockedApi.get).toHaveBeenCalledWith('/auth/me');
  });

  it('should restore user state on mount if authenticated', async () => {
    const mockUser = { id: '123', email: 'test@example.com' };
    mockedApi.get.mockResolvedValue({ data: mockUser });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isAuthenticated).toBe(true);
  });

  it('should login successfully', async () => {
    mockedApi.get.mockRejectedValue(new Error('Not authenticated'));
    const mockUser = { id: '123', email: 'test@example.com' };
    mockedApi.post.mockResolvedValue({ data: mockUser });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.login('test@example.com', 'password123');
    });

    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isAuthenticated).toBe(true);
    expect(mockedApi.post).toHaveBeenCalledWith('/auth/login', {
      email: 'test@example.com',
      password: 'password123',
    });
  });

  it('should handle login failure', async () => {
    mockedApi.get.mockRejectedValue(new Error('Not authenticated'));
    mockedApi.post.mockRejectedValue({
      response: { data: { message: 'Invalid credentials' } },
    });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await expect(
      act(async () => {
        await result.current.login('test@example.com', 'wrongpassword');
      }),
    ).rejects.toEqual({
      response: { data: { message: 'Invalid credentials' } },
    });

    expect(result.current.user).toBe(null);
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('should register successfully and redirect to login', async () => {
    mockedApi.get.mockRejectedValue(new Error('Not authenticated'));
    mockedApi.post.mockResolvedValue({
      data: { id: '123', email: 'new@example.com' },
    });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.register('new@example.com', 'password123');
    });

    expect(mockedApi.post).toHaveBeenCalledWith('/auth/register', {
      email: 'new@example.com',
      password: 'password123',
    });
    expect(result.current.user).toBe(null); // User remains null after registration
  });

  it('should logout successfully', async () => {
    const mockUser = { id: '123', email: 'test@example.com' };
    mockedApi.get.mockResolvedValue({ data: mockUser });
    mockedApi.post.mockResolvedValue({ data: {} });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.user).toEqual(mockUser);
    });

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.user).toBe(null);
    expect(result.current.isAuthenticated).toBe(false);
    expect(mockedApi.post).toHaveBeenCalledWith('/auth/logout');
  });

  it('should throw error when useAuth is used outside AuthProvider', () => {
    // Suppress console.error for this test
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    expect(() => {
      renderHook(() => useAuth());
    }).toThrow('useAuth must be used within AuthProvider');

    consoleError.mockRestore();
  });

  it('should expose checkAuth function', async () => {
    mockedApi.get.mockRejectedValue(new Error('Not authenticated'));

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(typeof result.current.checkAuth).toBe('function');
  });
});
