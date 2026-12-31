import * as React from 'react';
import { Ban, CheckCircle, Coins, Pencil, Search, Trash2 } from 'lucide-react';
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
  const [editTarget, setEditTarget] = React.useState<MemberRow | null>(null);
  const [editForm, setEditForm] = React.useState({ fullName: '', mobile: '', status: 'active' as 'active' | 'suspended', newMpin: '' });
  const [deleteTarget, setDeleteTarget] = React.useState<MemberRow | null>(null);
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

  function openEditMember(m: MemberRow) {
    setEditTarget(m);
    setEditForm({
      fullName: m.full_name,
      mobile: m.mobile,
      status: m.status === 'suspended' ? 'suspended' : 'active',
      newMpin: '',
    });
  }

  async function handleEditMemberSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ message?: string }>(`/api/v1/admin/members/${editTarget.user_id}`, {
        method: 'PUT',
        body: JSON.stringify({
          fullName: editForm.fullName.trim(),
          mobile: editForm.mobile.replace(/\D/g, '').slice(-10),
          status: editForm.status,
          newMpin: editForm.newMpin.replace(/\D/g, ''),
        }),
      });
      toast.success(res.message || 'Member updated.');
      setEditTarget(null);
      loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update member.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMember() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ message?: string }>(`/api/v1/admin/members/${deleteTarget.user_id}`, {
        method: 'DELETE',
      });
      toast.success(res.message || 'Member deleted.');
      setDeleteTarget(null);
      loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete member.');
    } finally {
      setBusy(false);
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
        <div className="w-full overflow-x-auto rounded-xl border border-[#444746]/40">
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow className="border-[#444746]/50">
                <TableHead className="whitespace-nowrap">Member</TableHead>
                <TableHead className="whitespace-nowrap">Mobile</TableHead>
                <TableHead className="whitespace-nowrap">Wallet</TableHead>
                <TableHead className="whitespace-nowrap">Mode</TableHead>
                <TableHead className="whitespace-nowrap">Status</TableHead>
                <TableHead className="w-[1%] whitespace-nowrap text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.user_id} className="border-[#444746]/40 align-middle">
                  <TableCell className="whitespace-nowrap font-semibold">{m.full_name}</TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums text-xs">+91 {m.mobile}</TableCell>
                  <TableCell className="whitespace-nowrap font-bold tabular-nums">₹{m.walletBalance}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Badge variant="outline">{m.is_demo ? 'Demo' : 'Verified'}</Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <button type="button" onClick={() => toggleStatus(m)} className="cursor-pointer">
                      <Badge variant={m.status === 'active' ? 'success' : 'destructive'}>{m.status}</Badge>
                    </button>
                  </TableCell>
                  <TableCell className="w-[1%] whitespace-nowrap text-right">
                    <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-full px-3 text-xs font-semibold shrink-0"
                        onClick={() => setAdjustTarget(m)}
                      >
                        <Coins className="h-3.5 w-3.5" aria-hidden="true" /> Balance
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-8 w-8 rounded-full shrink-0"
                        onClick={() => openEditMember(m)}
                        aria-label={`Edit ${m.full_name}`}
                        title="Edit member"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-8 w-8 rounded-full shrink-0"
                        onClick={() => toggleStatus(m)}
                        aria-label={m.status === 'active' ? `Suspend ${m.full_name}` : `Activate ${m.full_name}`}
                        title={m.status === 'active' ? 'Suspend member' : 'Activate member'}
                      >
                        {m.status === 'active' ? (
                          <Ban className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                        ) : (
                          <CheckCircle className="h-3.5 w-3.5 text-[#6DD58C]" aria-hidden="true" />
                        )}
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-8 w-8 rounded-full shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
                        onClick={() => setDeleteTarget(m)}
                        aria-label={`Delete ${m.full_name}`}
                        title="Delete member"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
        </div>

        {/* Edit Member Dialog */}
        <Dialog open={Boolean(editTarget)} onOpenChange={(o) => !o && setEditTarget(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Member</DialogTitle>
              <DialogDescription>
                Update name, mobile number, status, or optionally reset the 4-digit MPIN.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleEditMemberSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-mem-name">Full Name</Label>
                <Input
                  id="edit-mem-name"
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-mem-mobile">10-Digit Mobile</Label>
                  <Input
                    id="edit-mem-mobile"
                    inputMode="numeric"
                    maxLength={10}
                    value={editForm.mobile}
                    onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-mem-status">Status</Label>
                  <Select
                    value={editForm.status}
                    onValueChange={(val) => setEditForm({ ...editForm, status: val as 'active' | 'suspended' })}
                  >
                    <SelectTrigger id="edit-mem-status">
                      <SelectValue placeholder="Choose status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-mem-mpin">Reset 4-Digit MPIN (Optional)</Label>
                <Input
                  id="edit-mem-mpin"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="Leave blank to keep current MPIN"
                  value={editForm.newMpin}
                  onChange={(e) => setEditForm({ ...editForm, newMpin: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                  className="font-mono tracking-widest"
                />
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setEditTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" className="w-full sm:w-auto" disabled={busy}>
                  {busy ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Member Confirmation Dialog */}
        <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete {deleteTarget?.full_name}?</DialogTitle>
              <DialogDescription>
                Permanently removes <strong>{deleteTarget?.full_name}</strong> (+91 {deleteTarget?.mobile}) and revokes their active sessions.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="w-full sm:w-auto"
                disabled={busy}
                onClick={handleDeleteMember}
              >
                {busy ? 'Deleting...' : 'Delete Member'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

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
