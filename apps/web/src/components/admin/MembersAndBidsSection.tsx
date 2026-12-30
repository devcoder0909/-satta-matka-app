import * as React from 'react';
import { Ban, CheckCircle, Coins, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiRequest } from '@/lib/api';
import { toast } from 'sonner';

interface MemberRow {
  user_id: number;
  full_name: string;
  mobile: string;
  walletBalance: string;
  status: string;
  is_demo: number;
  created_at: string;
}

interface BidRow {
  bid_id: string;
  user_name: string;
  user_phone: string;
  market_name: string;
  session: string;
  game_type: string;
  digit: string;
  amount: string;
  status: string;
  bid_date: string;
}

export function MembersSection() {
  const [members, setMembers] = React.useState<MemberRow[]>([]);
  const [search, setSearch] = React.useState('');
  const [adjustTarget, setAdjustTarget] = React.useState<MemberRow | null>(null);
  const [adjForm, setAdjForm] = React.useState({ type: 'CREDIT' as 'CREDIT' | 'DEBIT', amount: '100', reason: '' });
  const [busy, setBusy] = React.useState(false);

  const loadMembers = React.useCallback(async () => {
    try {
      const res = await apiRequest<{ data: MemberRow[] }>(
        `/api/v1/admin/members?search=${encodeURIComponent(search)}`
      );
      setMembers(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load members.');
    }
  }, [search]);

  React.useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  async function toggleStatus(m: MemberRow) {
    const next = m.status === 'active' ? 'suspended' : 'active';
    try {
      await apiRequest(`/api/v1/admin/members/${m.user_id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status: next }),
      });
      toast.success(`${m.full_name} is now ${next}.`);
      loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed.');
    }
  }

  async function handleAdjustSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/admin/members/${adjustTarget.user_id}/adjust-balance`, {
        method: 'POST',
        body: JSON.stringify(adjForm),
      });
      toast.success('Wallet adjusted & logged in ledger.');
      setAdjustTarget(null);
      setAdjForm({ type: 'CREDIT', amount: '100', reason: '' });
      loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Balance adjustment failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Members Directory</CardTitle>
          <CardDescription>Search accounts, manage access status, or apply audited wallet adjustments.</CardDescription>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name or 10-digit phone..."
            className="h-10 rounded-full pl-10"
          />
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Member</TableHead>
              <TableHead>Mobile</TableHead>
              <TableHead>Wallet</TableHead>
              <TableHead>Mode</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((m) => (
              <TableRow key={m.user_id}>
                <TableCell className="font-semibold">{m.full_name}</TableCell>
                <TableCell className="tabular-nums text-xs">+91 {m.mobile}</TableCell>
                <TableCell className="font-bold tabular-nums">₹{m.walletBalance}</TableCell>
                <TableCell>
                  <Badge variant="outline">{m.is_demo ? 'Demo' : 'Verified'}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={m.status === 'active' ? 'success' : 'destructive'}>{m.status}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                    <Button size="sm" variant="outline" onClick={() => setAdjustTarget(m)}>
                      <Coins className="h-3.5 w-3.5" aria-hidden="true" /> Balance
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleStatus(m)}>
                      {m.status === 'active' ? (
                        <>
                          <Ban className="h-3.5 w-3.5 text-destructive" aria-hidden="true" /> Suspend
                        </>
                      ) : (
                        <>
                          <CheckCircle className="h-3.5 w-3.5 text-[#6DD58C]" aria-hidden="true" /> Activate
                        </>
                      )}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {members.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  No members registered yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        <Dialog open={Boolean(adjustTarget)} onOpenChange={(o) => !o && setAdjustTarget(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Adjust Wallet — {adjustTarget?.full_name}</DialogTitle>
              <DialogDescription>
                Current balance: ₹{adjustTarget?.walletBalance}. Creates an audited entry in credit_ledger.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAdjustSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="adj-type">Operation</Label>
                  <Select
                    value={adjForm.type}
                    onValueChange={(val) => setAdjForm({ ...adjForm, type: val as 'CREDIT' | 'DEBIT' })}
                  >
                    <SelectTrigger id="adj-type">
                      <SelectValue placeholder="Choose operation" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CREDIT">Credit (+)</SelectItem>
                      <SelectItem value="DEBIT">Debit (-)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="adj-amt">Amount (INR)</Label>
                  <Input
                    id="adj-amt"
                    type="number"
                    min="1"
                    step="0.01"
                    value={adjForm.amount}
                    onChange={(e) => setAdjForm({ ...adjForm, amount: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adj-reason">Audit Reason</Label>
                <Input
                  id="adj-reason"
                  value={adjForm.reason}
                  onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
                  placeholder="e.g. Demo test credit / support reconciliation"
                  required
                />
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setAdjustTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" className="w-full sm:w-auto" disabled={busy}>
                  {busy ? 'Applying...' : 'Confirm Adjustment'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

export function BidsSection() {
  const [bids, setBids] = React.useState<BidRow[]>([]);
  const [status, setStatus] = React.useState('');

  React.useEffect(() => {
    apiRequest<{ data: BidRow[] }>(`/api/v1/admin/bids?status=${encodeURIComponent(status)}`)
      .then((res) => setBids(res.data))
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load entries.'));
  }, [status]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Game Entries &amp; Settlement Log</CardTitle>
          <CardDescription>Recent user entries across markets, sessions, and statuses.</CardDescription>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['', 'Pending', 'Won', 'Lost'] as const).map((s) => (
            <button
              key={s || 'ALL'}
              type="button"
              onClick={() => setStatus(s)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                status === s ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'
              }`}
            >
              {s || 'All'}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Market</TableHead>
              <TableHead>Player</TableHead>
              <TableHead>Game &amp; Session</TableHead>
              <TableHead>Digit</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bids.map((b) => (
              <TableRow key={b.bid_id}>
                <TableCell className="font-semibold">
                  <div>{b.market_name}</div>
                  <div className="text-[11px] text-muted-foreground tabular-nums">{b.bid_date}</div>
                </TableCell>
                <TableCell>
                  <div className="text-sm">{b.user_name}</div>
                  <div className="text-xs text-muted-foreground tabular-nums">+91 {b.user_phone}</div>
                </TableCell>
                <TableCell className="text-xs">
                  {b.game_type} · <Badge variant="outline">{b.session}</Badge>
                </TableCell>
                <TableCell>
                  <code className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-bold">{b.digit}</code>
                </TableCell>
                <TableCell className="font-bold tabular-nums">₹{b.amount}</TableCell>
                <TableCell>
                  <Badge variant={b.status === 'Won' ? 'success' : b.status === 'Lost' ? 'destructive' : 'warning'}>
                    {b.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
            {bids.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  No entries recorded yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
