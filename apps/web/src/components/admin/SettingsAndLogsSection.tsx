import * as React from 'react';
import { Bell, Save, ShieldCheck, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiRequest } from '@/lib/api';
import { toast } from 'sonner';

interface SettingsBundle {
  brand: { brandName: string; tagline: string; brandColor: string; logoKey: string; apkUrl?: string };
  authConfig: { mode: 'demo' | 'msg91' | 'firebase'; otpEnabled: boolean; demoCodeHint: string };
  rates: Record<string, string>;
  terms: { autoDep: string; manualDep: string; minWth: string; maxWth: string; noticeText: string; customTerms: string };
  payment: { upiId: string; payeeName: string; whatsapp: string; directUpiEnabled: boolean; qrKey: string };
  availability: { paused: boolean; message: string };
}

export function SettingsSection() {
  const [data, setData] = React.useState<SettingsBundle | null>(null);
  const [savingKey, setSavingKey] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      const res = await apiRequest<{ data: SettingsBundle }>('/api/v1/admin/settings');
      setData(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load settings.');
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function saveSetting(key: string, value: unknown) {
    setSavingKey(key);
    try {
      await apiRequest('/api/v1/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ key, value }),
      });
      toast.success('Configuration saved.');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save.');
    } finally {
      setSavingKey(null);
    }
  }

  async function handleAssetUpload(kind: 'qr' | 'logo', file: File) {
    const form = new FormData();
    form.append('kind', kind);
    form.append('file', file);
    try {
      const res = await apiRequest<{ key: string }>('/api/v1/admin/settings/upload', {
        method: 'POST',
        body: form,
      });
      if (data && kind === 'qr') {
        const next = { ...data.payment, qrKey: res.key };
        setData({ ...data, payment: next });
        await saveSetting('payment_config', next);
      } else if (data && kind === 'logo') {
        const next = { ...data.brand, logoKey: res.key };
        setData({ ...data, brand: next });
        await saveSetting('brand_config', next);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    }
  }

  if (!data) return <div className="p-6 text-sm text-muted-foreground">Loading settings...</div>;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Application Branding & APK */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Application Branding &amp; APK Distribution</CardTitle>
            <Badge variant="default">BRAND</Badge>
          </div>
          <CardDescription>
            Configure application title, tagline, logo artwork, and Android APK distribution URL.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="brand-name">Brand Name</Label>
              <Input
                id="brand-name"
                value={data.brand.brandName}
                onChange={(e) => setData({ ...data, brand: { ...data.brand, brandName: e.target.value } })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="brand-tagline">Tagline</Label>
              <Input
                id="brand-tagline"
                value={data.brand.tagline}
                onChange={(e) => setData({ ...data, brand: { ...data.brand, tagline: e.target.value } })}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="brand-apk">Android APK Download URL</Label>
            <Input
              id="brand-apk"
              placeholder="https://expo.dev/artifacts/eas/...apk"
              value={data.brand.apkUrl || ''}
              onChange={(e) => setData({ ...data, brand: { ...data.brand, apkUrl: e.target.value } })}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button onClick={() => saveSetting('brand_config', data.brand)} disabled={savingKey === 'brand_config'}>
              <Save className="h-4 w-4" aria-hidden="true" /> Save Brand Config
            </Button>
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[#444746] bg-[#282A2C] px-4 text-sm font-semibold hover:bg-[#323538]">
              <Upload className="h-4 w-4" aria-hidden="true" /> Upload Brand Logo
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleAssetUpload('logo', e.target.files[0])}
              />
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Auth & Demo Mode */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Authentication &amp; Demo OTP Mode</CardTitle>
            <Badge variant={data.authConfig.mode === 'demo' ? 'warning' : 'success'}>
              {data.authConfig.mode.toUpperCase()}
            </Badge>
          </div>
          <CardDescription>
            Run Demo Phone + MPIN verification now, then switch to MSG91 or Firebase OTP anytime without app rebuilds.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="auth-mode">OTP Provider Mode</Label>
            <select
              id="auth-mode"
              value={data.authConfig.mode}
              onChange={(e) =>
                setData({
                  ...data,
                  authConfig: { ...data.authConfig, mode: e.target.value as SettingsBundle['authConfig']['mode'] },
                })
              }
              className="flex h-11 w-full rounded-2xl border border-[#444746] bg-[#282A2C] px-3.5 text-sm text-foreground"
            >
              <option value="demo">Demo Auth (In-App Code 1234 — $0 Free)</option>
              <option value="msg91">MSG91 SMS OTP (Live Provider)</option>
              <option value="firebase">Firebase Phone Auth (Live Provider)</option>
            </select>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border p-3">
            <div>
              <div className="text-sm font-semibold">Require OTP Step on Signup</div>
              <div className="text-xs text-muted-foreground">Shows Demo OTP verification before account creation</div>
            </div>
            <Switch
              checked={data.authConfig.otpEnabled}
              onCheckedChange={(checked) =>
                setData({ ...data, authConfig: { ...data.authConfig, otpEnabled: checked } })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="demo-hint">Demo OTP Code</Label>
            <Input
              id="demo-hint"
              maxLength={6}
              value={data.authConfig.demoCodeHint}
              onChange={(e) => setData({ ...data, authConfig: { ...data.authConfig, demoCodeHint: e.target.value } })}
            />
          </div>
          <Button
            onClick={() => saveSetting('auth_config', data.authConfig)}
            disabled={savingKey === 'auth_config'}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Save Auth Mode
          </Button>
        </CardContent>
      </Card>

      {/* Payment QR & UPI */}
      <Card>
        <CardHeader>
          <CardTitle>Payment QR, UPI &amp; Support</CardTitle>
          <CardDescription>Configure payee UPI details shown inside the Android Deposit wizard.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="upi-id">Business UPI ID</Label>
              <Input
                id="upi-id"
                value={data.payment.upiId}
                onChange={(e) => setData({ ...data, payment: { ...data.payment, upiId: e.target.value } })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payee-name">Payee Display Name</Label>
              <Input
                id="payee-name"
                value={data.payment.payeeName}
                onChange={(e) => setData({ ...data, payment: { ...data.payment, payeeName: e.target.value } })}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wa-num">Support WhatsApp Number</Label>
            <Input
              id="wa-num"
              placeholder="91XXXXXXXXXX"
              value={data.payment.whatsapp}
              onChange={(e) => setData({ ...data, payment: { ...data.payment, whatsapp: e.target.value } })}
            />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border p-3">
            <div>
              <div className="text-sm font-semibold">Enable Direct UPI App Intents</div>
              <div className="text-xs text-muted-foreground">PhonePe, Google Pay &amp; Any UPI deep links</div>
            </div>
            <Switch
              checked={data.payment.directUpiEnabled}
              onCheckedChange={(checked) =>
                setData({ ...data, payment: { ...data.payment, directUpiEnabled: checked } })
              }
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button onClick={() => saveSetting('payment_config', data.payment)} disabled={savingKey === 'payment_config'}>
              <Save className="h-4 w-4" aria-hidden="true" /> Save Payment Config
            </Button>
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[#444746] bg-[#282A2C] px-4 text-sm font-semibold hover:bg-[#323538]">
              <Upload className="h-4 w-4" aria-hidden="true" /> Upload QR
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleAssetUpload('qr', e.target.files[0])}
              />
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Game Win Rates */}
      <Card>
        <CardHeader>
          <CardTitle>Game Win Rates</CardTitle>
          <CardDescription>Format: &ldquo;10 ka 95&rdquo; (used automatically during result settlement).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {[
              ['sd', 'Single Digit'],
              ['jd', 'Jodi Digit'],
              ['rb', 'Red Bracket'],
              ['sp', 'Single Pana'],
              ['dp', 'Double Pana'],
              ['tp', 'Triple Pana'],
              ['hs', 'Half Sangam'],
              ['fs', 'Full Sangam'],
            ].map(([k, label]) => (
              <div key={k} className="space-y-1">
                <Label htmlFor={`rate-${k}`}>{label}</Label>
                <Input
                  id={`rate-${k}`}
                  value={data.rates[k] || ''}
                  onChange={(e) => setData({ ...data, rates: { ...data.rates, [k]: e.target.value } })}
                />
              </div>
            ))}
          </div>
          <Button onClick={() => saveSetting('game_win_rates', data.rates)} disabled={savingKey === 'game_win_rates'}>
            <Save className="h-4 w-4" aria-hidden="true" /> Update Win Rates
          </Button>
        </CardContent>
      </Card>

      {/* Service Availability & Limits */}
      <Card>
        <CardHeader>
          <CardTitle>Platform Rules &amp; Availability</CardTitle>
          <CardDescription>Control deposit/withdrawal thresholds and maintenance mode.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="min-dep">Min Deposit</Label>
              <Input
                id="min-dep"
                value={data.terms.autoDep}
                onChange={(e) => setData({ ...data, terms: { ...data.terms, autoDep: e.target.value } })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="min-wth">Min Withdraw</Label>
              <Input
                id="min-wth"
                value={data.terms.minWth}
                onChange={(e) => setData({ ...data, terms: { ...data.terms, minWth: e.target.value } })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="max-wth">Daily Max Wth</Label>
              <Input
                id="max-wth"
                value={data.terms.maxWth}
                onChange={(e) => setData({ ...data, terms: { ...data.terms, maxWth: e.target.value } })}
              />
            </div>
          </div>
          <Button onClick={() => saveSetting('terms_rules', data.terms)} variant="outline" disabled={savingKey === 'terms_rules'}>
            Save Limits
          </Button>

          <div className="border-t border-border pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">Pause New Customer Activity</div>
                <div className="text-xs text-muted-foreground">Blocks new signups, bids, and fund requests</div>
              </div>
              <Switch
                checked={data.availability.paused}
                onCheckedChange={(paused) =>
                  setData({ ...data, availability: { ...data.availability, paused } })
                }
              />
            </div>
            <Input
              value={data.availability.message}
              onChange={(e) => setData({ ...data, availability: { ...data.availability, message: e.target.value } })}
              placeholder="Maintenance notice displayed in Android app"
            />
            <Button
              variant={data.availability.paused ? 'destructive' : 'default'}
              onClick={() => saveSetting('service_availability', data.availability)}
              disabled={savingKey === 'service_availability'}
            >
              Save Availability State
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function AnnouncementsSection() {
  const [items, setItems] = React.useState<Array<{ id: number; title: string; message: string; status: string; created_at: string }>>([]);
  const [title, setTitle] = React.useState('');
  const [message, setMessage] = React.useState('');

  const load = React.useCallback(async () => {
    const res = await apiRequest<{ data: typeof items }>('/api/v1/admin/announcements');
    setItems(res.data);
  }, []);

  React.useEffect(() => {
    load().catch(() => {});
  }, [load]);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/v1/admin/announcements', {
      method: 'POST',
      body: JSON.stringify({ title, message }),
    });
    toast.success('Announcement published.');
    setTitle('');
    setMessage('');
    load();
  }

  async function toggleArchive(id: number, status: string) {
    await apiRequest(`/api/v1/admin/announcements/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE' }),
    });
    load();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Broadcast Notice</CardTitle>
          <CardDescription>Displayed in the Android app notifications inbox.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={publish} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="ann-title">Title</Label>
              <Input id="ann-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ann-msg">Message</Label>
              <textarea
                id="ann-msg"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                className="w-full rounded-lg border border-input bg-card p-3 text-sm"
              />
            </div>
            <Button type="submit" className="w-full">
              <Bell className="h-4 w-4" aria-hidden="true" /> Publish Notice
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Published Notices</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.map((it) => (
            <div key={it.id} className="flex items-start justify-between gap-3 rounded-xl border border-border p-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <strong className="text-sm">{it.title}</strong>
                  <Badge variant={it.status === 'ACTIVE' ? 'success' : 'secondary'}>{it.status}</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">{it.message}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => toggleArchive(it.id, it.status)}>
                {it.status === 'ACTIVE' ? 'Archive' : 'Restore'}
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function AuditLogSection() {
  const [logs, setLogs] = React.useState<Array<{ id: number; admin_user: string; action: string; target: string; details: string; created_at: string }>>([]);

  React.useEffect(() => {
    apiRequest<{ data: typeof logs }>('/api/v1/admin/audit-logs')
      .then((res) => setLogs(res.data))
      .catch(() => {});
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Administrator Audit Trail</CardTitle>
        <CardDescription>Immutable log of settlements, financial approvals, and configuration edits.</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Actor</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Target</TableHead>
              <TableHead>Details</TableHead>
              <TableHead>Time (UTC)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="font-semibold text-xs">{l.admin_user}</TableCell>
                <TableCell>
                  <Badge variant="outline">{l.action}</Badge>
                </TableCell>
                <TableCell className="font-mono text-xs">{l.target}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{l.details}</TableCell>
                <TableCell className="text-xs tabular-nums text-muted-foreground">{l.created_at}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
