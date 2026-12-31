import * as React from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  ChevronRight,
  Crown,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  Store,
  Ticket,
  Users,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Sidebar, SidebarContent, SidebarProvider, useSidebar } from '@/components/ui/sidebar';
import { MarketManagerSection, type AdminMarketRow } from '@/components/admin/MarketManagerSection';
const BidsSection = React.lazy(() => import('@/components/admin/MembersAndBidsSection').then((m) => ({ default: m.BidsSection })));
const MembersSection = React.lazy(() => import('@/components/admin/MembersAndBidsSection').then((m) => ({ default: m.MembersSection })));
const AnnouncementsSection = React.lazy(() => import('@/components/admin/SettingsAndLogsSection').then((m) => ({ default: m.AnnouncementsSection })));
const AuditLogSection = React.lazy(() => import('@/components/admin/SettingsAndLogsSection').then((m) => ({ default: m.AuditLogSection })));
const SettingsSection = React.lazy(() => import('@/components/admin/SettingsAndLogsSection').then((m) => ({ default: m.SettingsSection })));
const TransactionsSection = React.lazy(() => import('@/components/admin/TransactionsSection').then((m) => ({ default: m.TransactionsSection })));
import { apiRequest } from '@/lib/api';
import { toast } from 'sonner';

type AdminTab =
  | 'overview'
  | 'markets'
  | 'deposits'
  | 'withdrawals'
  | 'members'
  | 'bids'
  | 'announcements'
  | 'settings'
  | 'audit';

interface DashboardMetrics {
  istDate: string;
  totalUsers: number;
  totalWallet: string;
  totalMarkets: number;
  pendingDeposits: number;
  pendingWithdrawals: number;
  inProgressWithdrawals: number;
  todayBidsCount: number;
  todayBidsVolume: string;
  serviceAvailability: { paused: boolean; message: string };
  brandLogoUrl?: string | null;
}

function DashboardShell({ adminName, onLogout }: { adminName: string; onLogout: () => void }) {
  const [tab, setTab] = React.useState<AdminTab>('overview');
  const [metrics, setMetrics] = React.useState<DashboardMetrics | null>(null);
  const [markets, setMarkets] = React.useState<AdminMarketRow[]>([]);
  const [brandLogoUrl, setBrandLogoUrl] = React.useState<string | null>(null);
  const [logoFailed, setLogoFailed] = React.useState(false);
  const { open, setOpen, setMobileOpen } = useSidebar();

  const reloadAll = React.useCallback(async () => {
    try {
      const [dashRes, mktRes] = await Promise.all([
        apiRequest<{ data: DashboardMetrics }>('/api/v1/admin/dashboard'),
        apiRequest<{ data: AdminMarketRow[] }>('/api/v1/admin/markets'),
      ]);
      setMetrics(dashRes.data);
      setMarkets(mktRes.data);
      if (dashRes.data.brandLogoUrl) {
        setBrandLogoUrl(dashRes.data.brandLogoUrl);
        setLogoFailed(false);
      } else {
        setBrandLogoUrl(null);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to refresh dashboard.');
    }
  }, []);

  React.useEffect(() => {
    reloadAll();
  }, [reloadAll]);

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'markets', label: 'Markets & Results', icon: Store },
    { id: 'deposits', label: 'Deposits', icon: ArrowDownLeft, badge: metrics?.pendingDeposits },
    { id: 'withdrawals', label: 'Withdrawals', icon: ArrowUpRight, badge: metrics?.pendingWithdrawals },
    { id: 'members', label: 'Members', icon: Users },
    { id: 'bids', label: 'Game Entries', icon: Ticket },
    { id: 'announcements', label: 'Notices', icon: Bell },
    { id: 'settings', label: 'Settings & Auth', icon: Settings },
    { id: 'audit', label: 'Audit Trail', icon: Activity },
  ];

  return (
    <>
      <Sidebar>
        <div className="flex h-16 items-center gap-3 border-b border-[#444746]/60 px-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#0842A0] text-[#D3E3FD]">
            {brandLogoUrl && !logoFailed ? (
              <img
                src={brandLogoUrl}
                alt="Matka King logo"
                className="h-full w-full object-cover"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <Crown className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          {open && (
            <div className="min-w-0">
              <div className="font-display text-sm font-extrabold tracking-tight text-[#E3E3E3]">
                MATKA <span className="text-[#A8C7FA]">KING</span>
              </div>
              <div className="text-[10px] font-semibold tracking-wider text-[#8E918F]">ADMIN CONSOLE</div>
            </div>
          )}
        </div>
        <SidebarContent>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-full px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0842A0] text-[#D3E3FD] font-semibold'
                    : 'text-[#C4C7C5] hover:bg-[#1E1F20] hover:text-[#E3E3E3]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {open && <span className="truncate">{item.label}</span>}
                </span>
                {open && item.badge && item.badge > 0 ? (
                  <span className="rounded-full bg-[#A8C7FA] text-[#041E49] px-2 py-0.5 text-[11px] font-bold tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </SidebarContent>
        <div className="border-t border-[#444746]/60 p-3">
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-medium text-[#F2B8B5] hover:bg-[#410E0B]/60 cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {open && <span>Sign Out</span>}
          </button>
        </div>
      </Sidebar>

      <div className="flex min-w-0 flex-1 flex-col bg-[#131314]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#444746]/60 bg-[#131314]/90 px-4 backdrop-blur lg:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="hidden lg:inline-flex"
              onClick={() => setOpen((v) => !v)}
              aria-label="Toggle sidebar"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#E3E3E3]">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Badge variant={metrics?.serviceAvailability.paused ? 'destructive' : 'success'}>
              {metrics?.serviceAvailability.paused ? 'Paused' : 'Live'}
            </Badge>
            <Button variant="outline" size="sm" onClick={reloadAll}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <span className="hidden md:inline-flex items-center rounded-full bg-[#282A2C] px-3 py-1 text-xs font-semibold text-[#C4C7C5]">
              {adminName}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
                    <div>
                      <CardDescription>Total Members</CardDescription>
                      <CardTitle className="text-2xl tabular-nums mt-1">{metrics?.totalUsers ?? '—'}</CardTitle>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0842A0] text-[#D3E3FD]">
                      <Users className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground">Registered accounts</CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
                    <div>
                      <CardDescription>Wallet Liability</CardDescription>
                      <CardTitle className="text-2xl tabular-nums mt-1 text-[#6DD58C]">
                        ₹{metrics?.totalWallet ?? '0.00'}
                      </CardTitle>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0F3820] text-[#6DD58C]">
                      <Wallet className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground">Active player balances</CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
                    <div>
                      <CardDescription>Today&apos;s Play Volume</CardDescription>
                      <CardTitle className="text-2xl tabular-nums mt-1 text-[#A8C7FA]">
                        ₹{metrics?.todayBidsVolume ?? '0.00'}
                      </CardTitle>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0842A0] text-[#D3E3FD]">
                      <Ticket className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground tabular-nums">
                    {metrics?.todayBidsCount ?? 0} entries on {metrics?.istDate || 'today'}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
                    <div>
                      <CardDescription>Pending Queue</CardDescription>
                      <CardTitle className="text-2xl tabular-nums mt-1">
                        {(metrics?.pendingDeposits ?? 0) + (metrics?.pendingWithdrawals ?? 0)}
                      </CardTitle>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#3A2C0F] text-[#FDD663]">
                      <Activity className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground">
                    {metrics?.pendingDeposits ?? 0} deposits · {metrics?.pendingWithdrawals ?? 0} withdrawals
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setTab('deposits')}
                  className="group flex items-center justify-between rounded-3xl border border-[#444746]/70 bg-[#1E1F20] p-5 text-left transition-colors hover:bg-[#282A2C] cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-bold text-[#E3E3E3]">
                      Verify Deposits ({metrics?.pendingDeposits ?? 0})
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Inspect UTR numbers &amp; payment proofs to credit player wallets.
                    </p>
                  </div>
                  <div className="ml-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0842A0] text-[#D3E3FD]">
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('withdrawals')}
                  className="group flex items-center justify-between rounded-3xl border border-[#444746]/70 bg-[#1E1F20] p-5 text-left transition-colors hover:bg-[#282A2C] cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-bold text-[#E3E3E3]">
                      Process Withdrawals ({(metrics?.pendingWithdrawals ?? 0) + (metrics?.inProgressWithdrawals ?? 0)})
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Reveal encrypted UPI/bank targets and confirm payouts.
                    </p>
                  </div>
                  <div className="ml-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0F3820] text-[#6DD58C]">
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('markets')}
                  className="group flex items-center justify-between rounded-3xl border border-[#444746]/70 bg-[#1E1F20] p-5 text-left transition-colors hover:bg-[#282A2C] cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-bold text-[#E3E3E3]">
                      Declare Market Results ({metrics?.totalMarkets ?? 0})
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Check live bid liability across digits before settling results.
                    </p>
                  </div>
                  <div className="ml-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#282A2C] text-[#A8C7FA]">
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </div>
                </button>
              </div>

              <MarketManagerSection markets={markets} istDate={metrics?.istDate || ''} onReload={reloadAll} />
            </div>
          )}

          {tab === 'markets' && (
            <MarketManagerSection markets={markets} istDate={metrics?.istDate || ''} onReload={reloadAll} />
          )}
          <React.Suspense
            fallback={
              <div className="rounded-2xl border border-[#444746]/50 bg-[#1E1F20] p-8 text-center text-sm text-muted-foreground">
                Loading section...
              </div>
            }
          >
            {tab === 'deposits' && <TransactionsSection mode="DEPOSIT" />}
            {tab === 'withdrawals' && <TransactionsSection mode="WITHDRAW" />}
            {tab === 'members' && <MembersSection />}
            {tab === 'bids' && <BidsSection />}
            {tab === 'announcements' && <AnnouncementsSection />}
            {tab === 'settings' && <SettingsSection />}
            {tab === 'audit' && <AuditLogSection />}
          </React.Suspense>
        </main>
      </div>
    </>
  );
}

export function AdminDashboard({ adminName, onLogout }: { adminName: string; onLogout: () => void }) {
  return (
    <SidebarProvider>
      <DashboardShell adminName={adminName} onLogout={onLogout} />
    </SidebarProvider>
  );
}
