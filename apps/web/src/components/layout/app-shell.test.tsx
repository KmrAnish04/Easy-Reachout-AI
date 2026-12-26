import { fireEvent, render, screen, within } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { AppShell } from './app-shell';

jest.mock('next/navigation', () => ({ usePathname: jest.fn() }));
jest.mock('@/contexts/AuthContext', () => ({ useAuth: jest.fn() }));

const logout = jest.fn();

function renderAt(path: string) {
  (usePathname as jest.Mock).mockReturnValue(path);
  return render(<AppShell>Page</AppShell>);
}

const sidebarState = (container: HTMLElement) =>
  container.querySelector('[data-slot="sidebar"]')?.getAttribute('data-state');

beforeEach(() => {
  logout.mockReset();
  (useAuth as jest.Mock).mockReturnValue({
    user: { id: '1', email: 'priya@example.test' },
    logout,
  });
  // jsdom has no matchMedia, which the sidebar uses to spot phones.
  window.matchMedia = jest.fn().mockReturnValue({
    matches: false,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  });
  document.cookie = 'sidebar_state=; path=/; max-age=0';
});

describe('AppShell', () => {
  it.each([
    ['/jobs', 'Jobs'],
    ['/jobs/abc/edit', 'Jobs'],
    ['/jobs/new', 'Add job'],
  ])('marks the current link on %s', (path, label) => {
    renderAt(path);
    const nav = within(screen.getByRole('navigation', { name: 'Main' }));
    const current = nav
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent(label);
  });

  it('remembers that the sidebar was collapsed', () => {
    const first = renderAt('/jobs');
    expect(sidebarState(first.container)).toBe('expanded');
    fireEvent.click(screen.getByRole('button', { name: 'Toggle Sidebar' }));
    expect(sidebarState(first.container)).toBe('collapsed');
    first.unmount();

    const second = renderAt('/jobs');
    expect(sidebarState(second.container)).toBe('collapsed');
  });

  it('shows the email and logs out from the account menu', async () => {
    renderAt('/jobs');
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    expect(await screen.findByText('priya@example.test')).toBeVisible();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Logout' }));
    expect(logout).toHaveBeenCalledTimes(1);
  });
});
