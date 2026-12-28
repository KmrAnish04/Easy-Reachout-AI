import { renderHook, waitFor, act } from '@testing-library/react';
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

describe('AuthContext - Persistence Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthProvider>{children}</AuthProvider>
  );

  it('should persist authentication across page refreshes using /auth/me endpoint', async () => {
    // Simulate a user who was previously authenticated
    // On mount, the AuthProvider calls /auth/me to restore session
    const mockUser = { id: '123', email: 'persistent@example.com' };
    mockedApi.get.mockResolvedValue({ data: mockUser });

    const { result } = renderHook(() => useAuth(), { wrapper });

    // Should start loading
    expect(result.current.isLoading).toBe(true);

    // Wait for /auth/me to complete
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // User should be restored from /auth/me
    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isAuthenticated).toBe(true);
    expect(mockedApi.get).toHaveBeenCalledWith('/auth/me');
  });

  it('should handle session expiry on page refresh', async () => {
    // Simulate expired session - /auth/me returns 401
    mockedApi.get.mockRejectedValue({
      response: { status: 401, data: { message: 'Token expired' } },
    });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // User should not be restored
    expect(result.current.user).toBe(null);
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('should allow manual session check via checkAuth', async () => {
    // Initial state: not authenticated
    mockedApi.get.mockRejectedValueOnce(new Error('Not authenticated'));

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toBe(null);

    // User logs in elsewhere (e.g., another tab)
    // Now manually check auth
    const mockUser = { id: '456', email: 'synced@example.com' };
    mockedApi.get.mockResolvedValueOnce({ data: mockUser });

    await act(async () => {
      await result.current.checkAuth();
    });

    // User should now be synced
    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isAuthenticated).toBe(true);
  });

  it('should maintain loading state during authentication persistence check', async () => {
    // Create a promise we can control
    let resolveAuth: (value: any) => void;
    const authPromise = new Promise((resolve) => {
      resolveAuth = resolve;
    });

    mockedApi.get.mockReturnValue(authPromise as any);

    const { result } = renderHook(() => useAuth(), { wrapper });

    // Should be loading while waiting for /auth/me
    expect(result.current.isLoading).toBe(true);
    expect(result.current.user).toBe(null);

    // Resolve the auth check
    const mockUser = { id: '789', email: 'loading@example.com' };
    resolveAuth!({ data: mockUser });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toEqual(mockUser);
  });

  it('should handle network errors gracefully during persistence check', async () => {
    mockedApi.get.mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // Should not crash, just set user to null
    expect(result.current.user).toBe(null);
    expect(result.current.isAuthenticated).toBe(false);
  });
});
