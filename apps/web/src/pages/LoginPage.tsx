import * as React from 'react';
import { Crown, Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiRequest } from '@/lib/api';

interface LoginPageProps {
  onSuccess: () => void;
}

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [username, setUsername] = React.useState('admin');
  const [password, setPassword] = React.useState('');
  const [showPass, setShowPass] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiRequest('/api/v1/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#131314] px-4 py-10">
      <Card className="w-full max-w-md border-[#2C2F36] bg-[#1E1F22] text-[#E3E3E3] shadow-2xl">
        <CardHeader className="space-y-3 text-center pb-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#004A77] text-[#C2E7FF] ring-1 ring-[#8AB4F8]/25">
            <Crown className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <CardTitle className="font-display text-2xl font-extrabold tracking-tight text-[#E3E3E3]">
              MATKA <span className="text-[#8AB4F8]">KING</span>
            </CardTitle>
            <CardDescription className="text-[#9AA0A6] mt-1">
              Dark Fintech Operations &amp; Market Console
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-2xl border border-[#69231F] bg-[#410E0B] px-3.5 py-2.5 text-xs font-medium text-[#F2B8B5]"
              >
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="admin-user" className="text-[#C4C7C5]">
                Administrator Username
              </Label>
              <div className="relative">
                <User className="absolute left-3.5 top-3.5 h-4 w-4 text-[#8E918F]" aria-hidden="true" />
                <Input
                  id="admin-user"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                  className="bg-[#282A2F] border-[#3C4043] pl-10 text-[#E3E3E3] placeholder:text-[#8E918F]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="admin-pass" className="text-[#C4C7C5]">
                Password
              </Label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-[#8E918F]" aria-hidden="true" />
                <Input
                  id="admin-pass"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter admin password"
                  required
                  className="bg-[#282A2F] border-[#3C4043] pl-10 pr-11 text-[#E3E3E3] placeholder:text-[#8E918F]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-3 rounded-full p-1 text-[#8E918F] hover:text-[#E3E3E3] cursor-pointer"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full font-bold" disabled={loading}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {loading ? 'Signing in...' : 'Sign in to Console'}
            </Button>

            <p className="text-center text-xs text-[#9AA0A6] pt-1">
              Default local demo credentials: <code className="text-[#C2E7FF]">admin</code> /{' '}
              <code className="text-[#C2E7FF]">MatkaAdmin@2026</code>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
