import * as React from 'react';
import { Toaster } from 'sonner';
import { ThemeProvider } from '@/components/ThemeProvider';
import { apiRequest } from '@/lib/api';
import { AdminDashboard } from '@/pages/AdminDashboard';
import { LoginPage } from '@/pages/LoginPage';

interface AdminSession {
  adminId: number;
  username: string;
  displayName: string;
  role: string;
}

export function App() {
  const [admin, setAdmin] = React.useState<AdminSession | null>(null);
  const [checking, setChecking] = React.useState(true);

  const checkSession = React.useCallback(async () => {
    setChecking(true);
    try {
      const res = await apiRequest<{ admin: AdminSession }>('/api/v1/auth/admin/me');
      setAdmin(res.admin);
    } catch {
      setAdmin(null);
    } finally {
      setChecking(false);
    }
  }, []);

  React.useEffect(() => {
    checkSession();
  }, [checkSession]);

  async function handleLogout() {
    await apiRequest('/api/v1/auth/admin/logout', { method: 'POST' }).catch(() => {});
    setAdmin(null);
  }

  return (
    <ThemeProvider>
      <Toaster position="top-right" theme="dark" richColors />
      {checking ? (
        <div className="min-h-screen flex items-center justify-center bg-background text-sm text-muted-foreground">
          Loading Matka King Console...
        </div>
      ) : admin ? (
        <AdminDashboard adminName={admin.displayName} onLogout={handleLogout} />
      ) : (
        <LoginPage onSuccess={checkSession} />
      )}
    </ThemeProvider>
  );
}
