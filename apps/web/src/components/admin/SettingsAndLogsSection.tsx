import * as React from 'react';
import { Bell, CheckCircle2, Download, Eye, EyeOff, ImageIcon, KeyRound, Lock, MessageSquare, QrCode, RotateCcw, Save, ShieldCheck, Smartphone, Trash2, Upload } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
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
  otpSecrets: {
    msg91AuthKey: string;
    msg91TemplateId: string;
    msg91SenderId: string;
    firebaseApiKey: string;
    firebaseProjectId: string;
  };
  pushConfig: {
    enabled: boolean;
    projectId: string;
    senderId: string;
    clientEmail: string;
    privateKey: string;
    defaultChannel: string;
  };
  storageMode?: 'd1' | 'r2';
}

const AUTH_PROVIDERS: Array<{
  mode: SettingsBundle['authConfig']['mode'];
  title: string;
  subtitle: string;
  pill: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    mode: 'demo',
    title: 'Demo Auth (In-App)',
    subtitle: 'Instant deterministic code for zero-cost testing & staging.',
    pill: '$0 Free',
    icon: ShieldCheck,
  },
  {
    mode: 'msg91',
    title: 'MSG91 SMS OTP',
    subtitle: 'Transactional SMS delivery via MSG91 API secret.',
    pill: 'Live SMS',
    icon: MessageSquare,
  },
  {
    mode: 'firebase',
    title: 'Firebase Phone Auth',
    subtitle: 'Google Identity phone verification provider.',
    pill: 'Live OTP',
    icon: Smartphone,
  },
];

export function SettingsSection() {
  const [data, setData] = React.useState<SettingsBundle | null>(null);
  const [savingKey, setSavingKey] = React.useState<string | null>(null);
  const [showSecrets, setShowSecrets] = React.useState(false);
  const [pwForm, setPwForm] = React.useState({ currentPassword: '', newPassword: '' });
  const [pwBusy, setPwBusy] = React.useState(false);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [resetConfirm, setResetConfirm] = React.useState('');
  const [resetBusy, setResetBusy] = React.useState(false);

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

  async function compressImageForUpload(file: File): Promise<File> {
    if (file.size <= 450 * 1024 || !file.type.startsWith('image/')) return file;
    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Could not decode image.'));
        el.src = imgUrl;
      });
      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', 0.82)
      );
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.[^.]+$/, '.webp'), { type: 'image/webp' });
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  }

  async function handleAssetUpload(kind: 'qr' | 'logo', rawFile: File) {
    try {
      const file = await compressImageForUpload(rawFile);
      const form = new FormData();
      form.append('kind', kind);
      form.append('file', file);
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

  async function handleRemoveAsset(kind: 'qr' | 'logo') {
    if (!data) return;
    if (kind === 'qr') {
      const next = { ...data.payment, qrKey: '' };
      setData({ ...data, payment: next });
      await saveSetting('payment_config', next);
    } else {
      const next = { ...data.brand, logoKey: '' };
      setData({ ...data, brand: next });
      await saveSetting('brand_config', next);
    }
  }

  function assetPreviewUrl(key?: string) {
    if (!key) return null;
    return `/api/v1/public/assets/${key.split('/').map(encodeURIComponent).join('/')}`;
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwBusy(true);
    try {
      const res = await apiRequest<{ message?: string }>('/api/v1/admin/account/change-password', {
        method: 'POST',
        body: JSON.stringify(pwForm),
      });
      toast.success(res.message || 'Admin password updated.');
      setPwForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to change password.');
    } finally {
      setPwBusy(false);
    }
  }

  async function handleExportConfig() {
    try {
      const snapshot = await apiRequest<Record<string, unknown>>('/api/v1/admin/export-config');
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(data?.brand.brandName || 'client').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-config.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Config snapshot downloaded.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed.');
    }
  }

  async function handleDemoReset() {
    setResetBusy(true);
    try {
      const res = await apiRequest<{ message?: string }>('/api/v1/admin/demo-reset', {
        method: 'POST',
        body: JSON.stringify({ confirmText: resetConfirm.trim() }),
      });
      toast.success(res.message || 'Demo activity cleared.');
      setResetOpen(false);
      setResetConfirm('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setResetBusy(false);
    }
  }

  if (!data) return <div className="p-6 text-sm text-muted-foreground">Loading settings...</div>;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Authentication & Demo OTP Mode — Full-Width Featured Card */}
      <Card className="lg:col-span-2">
        <CardHeader className="p-4 sm:p-6 pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0842A0] text-[#D3E3FD]">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-1">
                <CardTitle className="text-base sm:text-lg leading-snug">
                  Authentication &amp; Demo OTP Mode
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm leading-relaxed">
                  Run Demo Phone + MPIN verification now, or switch to live MSG91 / Firebase OTP anytime without app rebuilds.
                </CardDescription>
              </div>
            </div>
            <Badge
              variant={data.authConfig.mode === 'demo' ? 'warning' : 'success'}
              className="self-start sm:self-center shrink-0 px-3 py-1"
            >
              {data.authConfig.mode === 'demo' ? 'DEMO MODE ACTIVE' : `${data.authConfig.mode.toUpperCase()} LIVE`}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0 space-y-5">
          {/* Provider Selector Cards */}
          <div className="space-y-2">
            <Label id="auth-provider-group-label" className="text-xs uppercase tracking-wider text-muted-foreground">
              OTP Provider Mode
            </Label>
            <div
              role="radiogroup"
              aria-labelledby="auth-provider-group-label"
              className="grid grid-cols-1 md:grid-cols-3 gap-3"
            >
              {AUTH_PROVIDERS.map((provider) => {
                const Icon = provider.icon;
                const active = data.authConfig.mode === provider.mode;
                return (
                  <button
                    key={provider.mode}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() =>
                      setData({
                        ...data,
                        authConfig: { ...data.authConfig, mode: provider.mode },
                      })
                    }
                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? 'border-[#A8C7FA] bg-[#0842A0]/45 shadow-sm'
                        : 'border-[#444746]/70 bg-[#282A2C]/80 hover:bg-[#282A2C]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          active ? 'bg-[#0842A0] text-[#D3E3FD]' : 'bg-[#1E1F20] text-[#9AA0A6]'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          active ? 'bg-[#A8C7FA] text-[#041E49]' : 'bg-[#1E1F20] text-[#C4C7C5]'
                        }`}
                      >
                        {active && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                        {provider.pill}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-sm font-bold text-[#E3E3E3]">{provider.title}</div>
                      <p className="text-xs text-[#C4C7C5] leading-relaxed">{provider.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Signup OTP Toggle + Demo Code Input */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#444746]/70 bg-[#282A2C]/80 p-4 min-h-[78px]">
              <div className="min-w-0 space-y-0.5">
                <Label htmlFor="otp-signup-switch" className="text-sm font-semibold text-[#E3E3E3] cursor-pointer">
                  Require OTP Step on Signup
                </Label>
                <p className="text-xs text-muted-foreground leading-snug">
                  Prompts phone verification before creating a player account
                </p>
              </div>
              <Switch
                id="otp-signup-switch"
                checked={data.authConfig.otpEnabled}
                onCheckedChange={(checked) =>
                  setData({ ...data, authConfig: { ...data.authConfig, otpEnabled: checked } })
                }
              />
            </div>

            <div className="flex flex-col justify-center gap-1.5 rounded-2xl border border-[#444746]/70 bg-[#282A2C]/80 p-4 min-h-[78px]">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="demo-hint" className="text-sm font-semibold text-[#E3E3E3]">
                  Demo OTP Code
                </Label>
                <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                  {data.authConfig.mode === 'demo' ? 'Auto-hint shown in app' : 'Fallback disabled in live mode'}
                </span>
              </div>
              <Input
                id="demo-hint"
                maxLength={6}
                inputMode="numeric"
                value={data.authConfig.demoCodeHint}
                onChange={(e) => setData({ ...data, authConfig: { ...data.authConfig, demoCodeHint: e.target.value } })}
                className="h-10 bg-[#1E1F20] font-mono font-bold tracking-widest tabular-nums"
              />
            </div>
          </div>

          {/* Provider-Specific Live Credentials */}
          {data.authConfig.mode === 'msg91' && (
            <div className="space-y-3 rounded-2xl border border-[#444746]/70 bg-[#1E1F20]/90 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-[#E3E3E3]">MSG91 SMS OTP Credentials</div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-full px-3 text-xs"
                  onClick={() => setShowSecrets((v) => !v)}
                >
                  {showSecrets ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                  {showSecrets ? 'Hide Keys' : 'Show Keys'}
                </Button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="msg91-auth-key">Auth Key</Label>
                  <Input
                    id="msg91-auth-key"
                    type={showSecrets ? 'text' : 'password'}
                    placeholder="MSG91 Auth Key"
                    value={data.otpSecrets.msg91AuthKey}
                    onChange={(e) =>
                      setData({ ...data, otpSecrets: { ...data.otpSecrets, msg91AuthKey: e.target.value } })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="msg91-template">DLT Template ID</Label>
                  <Input
                    id="msg91-template"
                    placeholder="Template ID"
                    value={data.otpSecrets.msg91TemplateId}
                    onChange={(e) =>
                      setData({ ...data, otpSecrets: { ...data.otpSecrets, msg91TemplateId: e.target.value } })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="msg91-sender">Sender ID</Label>
                  <Input
                    id="msg91-sender"
                    placeholder="e.g. MATKAK"
                    maxLength={10}
                    value={data.otpSecrets.msg91SenderId}
                    onChange={(e) =>
                      setData({ ...data, otpSecrets: { ...data.otpSecrets, msg91SenderId: e.target.value } })
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={savingKey === 'otp_provider_secrets'}
                  onClick={() => saveSetting('otp_provider_secrets', data.otpSecrets)}
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  {savingKey === 'otp_provider_secrets' ? 'Saving...' : 'Save MSG91 Keys'}
                </Button>
              </div>
            </div>
          )}

          {data.authConfig.mode === 'firebase' && (
            <div className="space-y-3 rounded-2xl border border-[#444746]/70 bg-[#1E1F20]/90 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-[#E3E3E3]">Firebase Phone Auth Credentials</div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-full px-3 text-xs"
                  onClick={() => setShowSecrets((v) => !v)}
                >
                  {showSecrets ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                  {showSecrets ? 'Hide Keys' : 'Show Keys'}
                </Button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="fb-api-key">Web API Key</Label>
                  <Input
                    id="fb-api-key"
                    type={showSecrets ? 'text' : 'password'}
                    placeholder="AIzaSy..."
                    value={data.otpSecrets.firebaseApiKey}
                    onChange={(e) =>
                      setData({ ...data, otpSecrets: { ...data.otpSecrets, firebaseApiKey: e.target.value } })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fb-project-id">Firebase Project ID</Label>
                  <Input
                    id="fb-project-id"
                    placeholder="my-app-project-id"
                    value={data.otpSecrets.firebaseProjectId}
                    onChange={(e) =>
                      setData({ ...data, otpSecrets: { ...data.otpSecrets, firebaseProjectId: e.target.value } })
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={savingKey === 'otp_provider_secrets'}
                  onClick={() => saveSetting('otp_provider_secrets', data.otpSecrets)}
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  {savingKey === 'otp_provider_secrets' ? 'Saving...' : 'Save Firebase Keys'}
                </Button>
              </div>
            </div>
          )}

          {/* Aligned Footer Bar */}
          <div className="flex flex-col-reverse gap-3 border-t border-[#444746]/50 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Changes apply immediately across Android login, registration, and MPIN recovery flows.
            </p>
            <Button
              onClick={() => saveSetting('auth_config', data.authConfig)}
              disabled={savingKey === 'auth_config'}
              className="w-full sm:w-auto shrink-0"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {savingKey === 'auth_config' ? 'Saving...' : 'Save Auth Mode'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Application Branding & APK */}
      <Card className="flex flex-col">
        <CardHeader className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Application Branding &amp; APK Distribution</CardTitle>
            <Badge variant="default">BRAND</Badge>
          </div>
          <CardDescription>
            Configure application title, tagline, logo artwork, and Android APK distribution URL.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-3">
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

            {/* Brand Logo Live Preview */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 rounded-2xl border border-[#444746]/70 bg-[#282A2C]/50 p-3.5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#444746]/80 bg-[#131314]">
                {assetPreviewUrl(data.brand.logoKey) ? (
                  <img
                    src={assetPreviewUrl(data.brand.logoKey)!}
                    alt={`${data.brand.brandName || 'Brand'} logo preview`}
                    className="h-full w-full object-contain p-1"
                  />
                ) : (
                  <ImageIcon className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">App Logo Preview</span>
                  <Badge variant={data.brand.logoKey ? 'success' : 'secondary'}>
                    {data.brand.logoKey ? 'Active' : 'Not Uploaded'}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground truncate">
                  {data.brand.logoKey
                    ? 'Replacing automatically deletes the old image to save storage.'
                    : 'Upload a square PNG, JPEG, or WebP logo (recommended 512×512).'}
                </p>
              </div>
              {data.brand.logoKey && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30 shrink-0"
                  onClick={() => handleRemoveAsset('logo')}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                </Button>
              )}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 pt-2 border-t border-[#444746]/40">
            <Button
              onClick={() => saveSetting('brand_config', data.brand)}
              disabled={savingKey === 'brand_config'}
              className="w-full sm:w-auto"
            >
              <Save className="h-4 w-4" aria-hidden="true" /> Save Brand Config
            </Button>
            <label className="inline-flex h-10 w-full sm:w-auto justify-center cursor-pointer items-center gap-2 rounded-full border border-[#444746] bg-[#282A2C] px-4 text-sm font-semibold hover:bg-[#323538]">
              <Upload className="h-4 w-4" aria-hidden="true" /> {data.brand.logoKey ? 'Replace Logo' : 'Upload Brand Logo'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) handleAssetUpload('logo', file);
                }}
              />
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Payment QR & UPI */}
      <Card className="flex flex-col">
        <CardHeader className="p-4 sm:p-5">
          <CardTitle>Payment QR, UPI &amp; Support</CardTitle>
          <CardDescription>Configure payee UPI details shown inside the Android Deposit wizard.</CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#444746]/70 bg-[#282A2C]/60 p-3.5">
              <div className="min-w-0">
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

            {/* Payment QR Live Preview */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 rounded-2xl border border-[#444746]/70 bg-[#282A2C]/50 p-3.5">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#444746]/80 bg-white">
                {assetPreviewUrl(data.payment.qrKey) ? (
                  <img
                    src={assetPreviewUrl(data.payment.qrKey)!}
                    alt="UPI Payment QR preview"
                    className="h-full w-full object-contain p-1.5"
                  />
                ) : (
                  <QrCode className="h-8 w-8 text-[#444746]" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">UPI QR Preview</span>
                  <Badge variant={data.payment.qrKey ? 'success' : 'secondary'}>
                    {data.payment.qrKey ? 'Active' : 'Not Uploaded'}
                  </Badge>
                </div>
                <p className="text-xs font-mono text-foreground/90 truncate">
                  {data.payment.payeeName || 'Payee'} · {data.payment.upiId || 'No UPI ID'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {data.payment.qrKey
                    ? 'Shown inside the Android Deposit screen. Old QR is deleted when replaced.'
                    : 'Upload a clear scannable UPI QR image (PNG, JPEG, or WebP).'}
                </p>
              </div>
              {data.payment.qrKey && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30 shrink-0"
                  onClick={() => handleRemoveAsset('qr')}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                </Button>
              )}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 pt-2 border-t border-[#444746]/40">
            <Button
              onClick={() => saveSetting('payment_config', data.payment)}
              disabled={savingKey === 'payment_config'}
              className="w-full sm:w-auto"
            >
              <Save className="h-4 w-4" aria-hidden="true" /> Save Payment Config
            </Button>
            <label className="inline-flex h-10 w-full sm:w-auto justify-center cursor-pointer items-center gap-2 rounded-full border border-[#444746] bg-[#282A2C] px-4 text-sm font-semibold hover:bg-[#323538]">
              <Upload className="h-4 w-4" aria-hidden="true" /> {data.payment.qrKey ? 'Replace QR' : 'Upload QR'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) handleAssetUpload('qr', file);
                }}
              />
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Game Win Rates */}
      <Card className="flex flex-col">
        <CardHeader className="p-4 sm:p-5">
          <CardTitle>Game Win Rates</CardTitle>
          <CardDescription>Format: &ldquo;10 ka 95&rdquo; (used automatically during result settlement).</CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0 flex-1 flex flex-col justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          <div className="pt-2 border-t border-[#444746]/40">
            <Button
              onClick={() => saveSetting('game_win_rates', data.rates)}
              disabled={savingKey === 'game_win_rates'}
              className="w-full sm:w-auto"
            >
              <Save className="h-4 w-4" aria-hidden="true" /> Update Win Rates
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Service Availability & Limits */}
      <Card className="flex flex-col">
        <CardHeader className="p-4 sm:p-5">
          <CardTitle>Platform Rules &amp; Availability</CardTitle>
          <CardDescription>Control deposit/withdrawal thresholds and maintenance mode.</CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
              <Button
                onClick={() => saveSetting('terms_rules', data.terms)}
                variant="outline"
                disabled={savingKey === 'terms_rules'}
                className="w-full sm:w-auto"
              >
                Save Limits
              </Button>
            </div>

            <div className="border-t border-[#444746]/50 pt-4 space-y-3">
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#444746]/70 bg-[#282A2C]/60 p-3.5">
                <div className="min-w-0">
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
            </div>
          </div>

          <div className="pt-2 border-t border-[#444746]/40">
            <Button
              variant={data.availability.paused ? 'destructive' : 'default'}
              onClick={() => saveSetting('service_availability', data.availability)}
              disabled={savingKey === 'service_availability'}
              className="w-full sm:w-auto"
            >
              Save Availability State
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Push Notifications Setup (FCM) — Full-Width Card */}
      <Card className="lg:col-span-2">
        <CardHeader className="p-4 sm:p-6 pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0F3820] text-[#6DD58C]">
                <Bell className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-1">
                <CardTitle className="text-base sm:text-lg leading-snug">
                  Push Notifications (Firebase FCM)
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm leading-relaxed">
                  Configure client Firebase Cloud Messaging credentials for live result alerts, deposits, and notices.
                </CardDescription>
              </div>
            </div>
            <Badge
              variant={data.pushConfig.enabled && data.pushConfig.projectId ? 'success' : 'secondary'}
              className="self-start sm:self-center shrink-0 px-3 py-1"
            >
              {data.pushConfig.enabled && data.pushConfig.projectId ? 'FCM ACTIVE' : 'NOT CONFIGURED'}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0 space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#444746]/70 bg-[#282A2C]/80 p-4">
            <div className="min-w-0 space-y-0.5">
              <Label htmlFor="push-enabled-switch" className="text-sm font-semibold text-[#E3E3E3] cursor-pointer">
                Enable Push Delivery
              </Label>
              <p className="text-xs text-muted-foreground">
                Sends automated alerts when results are declared or announcements are published
              </p>
            </div>
            <Switch
              id="push-enabled-switch"
              checked={data.pushConfig.enabled}
              onCheckedChange={(enabled) =>
                setData({ ...data, pushConfig: { ...data.pushConfig, enabled } })
              }
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="fcm-project-id">FCM Project ID</Label>
              <Input
                id="fcm-project-id"
                placeholder="e.g. my-client-app"
                value={data.pushConfig.projectId}
                onChange={(e) =>
                  setData({ ...data, pushConfig: { ...data.pushConfig, projectId: e.target.value } })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fcm-sender-id">Sender ID</Label>
              <Input
                id="fcm-sender-id"
                placeholder="e.g. 123456789012"
                value={data.pushConfig.senderId}
                onChange={(e) =>
                  setData({ ...data, pushConfig: { ...data.pushConfig, senderId: e.target.value } })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fcm-channel">Default Android Channel</Label>
              <Input
                id="fcm-channel"
                placeholder="default"
                value={data.pushConfig.defaultChannel}
                onChange={(e) =>
                  setData({ ...data, pushConfig: { ...data.pushConfig, defaultChannel: e.target.value } })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="fcm-client-email">Service Account Email</Label>
              <Input
                id="fcm-client-email"
                placeholder="firebase-adminsdk@..."
                value={data.pushConfig.clientEmail}
                onChange={(e) =>
                  setData({ ...data, pushConfig: { ...data.pushConfig, clientEmail: e.target.value } })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fcm-private-key">Service Account Private Key</Label>
              <Input
                id="fcm-private-key"
                type={showSecrets ? 'text' : 'password'}
                placeholder="-----BEGIN PRIVATE KEY-----..."
                value={data.pushConfig.privateKey}
                onChange={(e) =>
                  setData({ ...data, pushConfig: { ...data.pushConfig, privateKey: e.target.value } })
                }
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-[#444746]/50 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="outline" className="uppercase">
                Storage: {data.storageMode === 'r2' ? 'Cloudflare R2' : 'D1 SQLite'}
              </Badge>
              <span>Stored securely in admin-only database settings.</span>
            </div>
            <Button
              onClick={() => saveSetting('push_config', data.pushConfig)}
              disabled={savingKey === 'push_config'}
              className="w-full sm:w-auto shrink-0"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {savingKey === 'push_config' ? 'Saving...' : 'Save Push Config'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Admin Password & Client Handoff Controls */}
      <Card className="lg:col-span-2">
        <CardHeader className="p-4 sm:p-6 pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2C2147] text-[#D0BCFF]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-1">
                <CardTitle className="text-base sm:text-lg leading-snug">
                  Admin Security &amp; Deployment Controls
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm leading-relaxed">
                  Rotate admin password, export non-secret client configuration, or clear demo activity before handoff.
                </CardDescription>
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0 space-y-5">
          <form
            onSubmit={handleChangePassword}
            className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end rounded-2xl border border-[#444746]/70 bg-[#282A2C]/60 p-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="admin-cur-pw">Current Admin Password</Label>
              <Input
                id="admin-cur-pw"
                type="password"
                required
                placeholder="Enter current password"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="admin-new-pw">New Admin Password</Label>
              <Input
                id="admin-new-pw"
                type="password"
                required
                minLength={6}
                placeholder="Min 6 characters"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              />
            </div>
            <Button type="submit" disabled={pwBusy} className="w-full md:w-auto">
              <Lock className="h-4 w-4" aria-hidden="true" />
              {pwBusy ? 'Updating...' : 'Update Password'}
            </Button>
          </form>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#444746]/50 pt-4">
            <div className="text-xs text-muted-foreground">
              Export snapshots brand, rates, limits, UPI info, and market list (excludes secret keys).
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={handleExportConfig}>
                <Download className="h-4 w-4" aria-hidden="true" /> Export Config JSON
              </Button>
              <Button type="button" variant="destructive" onClick={() => setResetOpen(true)}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> Clear Demo Activity
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={resetOpen} onOpenChange={(open) => !open && setResetOpen(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear Demo Activity?</DialogTitle>
            <DialogDescription>
              Deletes all bids, transactions, declared results, and announcements. Markets, rates, brand, payment info, and your admin account remain untouched. Type <strong>RESET</strong> to confirm.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={resetConfirm}
              onChange={(e) => setResetConfirm(e.target.value)}
              placeholder="Type RESET to confirm"
              className="font-mono tracking-widest"
            />
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setResetOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={resetBusy || resetConfirm.trim() !== 'RESET'}
                onClick={handleDemoReset}
              >
                {resetBusy ? 'Clearing...' : 'Confirm Reset'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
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
                className="w-full rounded-2xl border border-[#444746] bg-[#282A2C] p-3.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
            <div
              key={it.id}
              className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between rounded-2xl border border-[#444746]/70 bg-[#282A2C]/50 p-3.5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm">{it.title}</strong>
                  <Badge variant={it.status === 'ACTIVE' ? 'success' : 'secondary'}>{it.status}</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1 break-words">{it.message}</p>
              </div>
              <Button size="sm" variant="outline" className="self-start shrink-0" onClick={() => toggleArchive(it.id, it.status)}>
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
