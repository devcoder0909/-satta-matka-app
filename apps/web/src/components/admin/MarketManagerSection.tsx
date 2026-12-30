import * as React from 'react';
import { BarChart3, Moon, Pencil, Plus, RefreshCw, Search, ShieldAlert, Sun, Trash2, Trophy } from 'lucide-react';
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

export interface AdminMarketRow {
  market_id: number;
  market_name: string;
  category: 'day' | 'night';
  open_time: string;
  close_time: string;
  result: string;
  status: 'running' | 'closed';
}

interface ExposureData {
  marketName: string;
  date: string;
  pendingBidsCount: number;
  totalCollection: string;
  digitExposure: Array<{ digit: string; openPayout: string; closePayout: string }>;
  topLiabilities: Array<{ gameType: string; session: string; digit: string; stake: string; potentialPayout: string; count: number }>;
}

interface PreviewData {
  marketName: string;
  date: string;
  result: string;
  totalPendingBids: number;
  estimatedWinners: number;
  estimatedPayout: string;
}

export function MarketManagerSection({
  markets,
  istDate,
  onReload,
}: {
  markets: AdminMarketRow[];
  istDate: string;
  onReload: () => void;
}) {
  const [filterCat, setFilterCat] = React.useState<'ALL' | 'day' | 'night'>('ALL');
  const [search, setSearch] = React.useState('');
  const [addOpen, setAddOpen] = React.useState(false);
  const [newMarket, setNewMarket] = React.useState({
    marketName: '',
    category: 'day' as 'day' | 'night',
    openTime: '10:00 AM',
    closeTime: '12:00 PM',
  });

  const [editMarket, setEditMarket] = React.useState<AdminMarketRow | null>(null);
  const [editForm, setEditForm] = React.useState({
    marketName: '',
    category: 'day' as 'day' | 'night',
    openTime: '',
    closeTime: '',
    status: 'running' as 'running' | 'closed',
  });
  const [deleteMarket, setDeleteMarket] = React.useState<AdminMarketRow | null>(null);

  const [resultMarket, setResultMarket] = React.useState<AdminMarketRow | null>(null);
  const [resultForm, setResultForm] = React.useState({
    date: istDate,
    openPanna: '',
    closePanna: '',
    reason: '',
  });
  const [exposure, setExposure] = React.useState<ExposureData | null>(null);
  const [preview, setPreview] = React.useState<PreviewData | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    setResultForm((prev) => ({ ...prev, date: istDate || prev.date }));
  }, [istDate]);

  const filtered = React.useMemo(() => {
    return markets.filter((m) => {
      if (filterCat !== 'ALL' && m.category !== filterCat) return false;
      if (search.trim() && !m.market_name.toLowerCase().includes(search.trim().toLowerCase())) return false;
      return true;
    });
  }, [markets, filterCat, search]);

  async function handleCreateMarket(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/v1/admin/markets', {
        method: 'POST',
        body: JSON.stringify(newMarket),
      });
      toast.success(`Market ${newMarket.marketName.toUpperCase()} added.`);
      setAddOpen(false);
      setNewMarket({ marketName: '', category: 'day', openTime: '10:00 AM', closeTime: '12:00 PM' });
      onReload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create market.');
    } finally {
      setBusy(false);
    }
  }

  async function openResultDrawer(market: AdminMarketRow) {
    setResultMarket(market);
    setPreview(null);
    const parts = market.result.split(/[-_]/);
    setResultForm({
      date: istDate,
      openPanna: /^[0-9]{3}$/.test(parts[0] || '') ? parts[0] : '',
      closePanna: /^[0-9]{3}$/.test(parts[2] || '') ? parts[2] : '',
      reason: '',
    });
    try {
      const res = await apiRequest<{ data: ExposureData }>(
        `/api/v1/admin/markets/${encodeURIComponent(market.market_name)}/exposure?date=${encodeURIComponent(istDate)}`
      );
      setExposure(res.data);
    } catch {
      setExposure(null);
    }
  }

  async function handleResultAction(action: 'preview' | 'live_open' | 'publish' | 'reset' | 'correct_result') {
    if (!resultMarket) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ message?: string; preview?: PreviewData }>('/api/v1/admin/results', {
        method: 'POST',
        body: JSON.stringify({
          marketName: resultMarket.market_name,
          date: resultForm.date,
          action,
          openPanna: resultForm.openPanna,
          closePanna: resultForm.closePanna,
          reason: resultForm.reason,
        }),
      });
      if (action === 'preview' && res.preview) {
        setPreview(res.preview);
        toast.info(`Preview: ${res.preview.estimatedWinners} winners · Payout ₹${res.preview.estimatedPayout}`);
      } else {
        toast.success(res.message || 'Result updated.');
        setResultMarket(null);
        onReload();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Result action failed.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleMarketStatus(m: AdminMarketRow) {
    const next = m.status === 'running' ? 'closed' : 'running';
    try {
      await apiRequest(`/api/v1/admin/markets/${m.market_id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: next }),
      });
      toast.success(`${m.market_name} marked ${next}.`);
      onReload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  }

  function openEditDialog(m: AdminMarketRow) {
    setEditMarket(m);
    setEditForm({
      marketName: m.market_name,
      category: m.category,
      openTime: m.open_time,
      closeTime: m.close_time,
      status: m.status,
    });
  }

  async function handleUpdateMarket(e: React.FormEvent) {
    e.preventDefault();
    if (!editMarket) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ message?: string }>(`/api/v1/admin/markets/${editMarket.market_id}`, {
        method: 'PUT',
        body: JSON.stringify({
          marketName: editForm.marketName.trim().toUpperCase(),
          category: editForm.category,
          openTime: editForm.openTime.trim().toUpperCase(),
          closeTime: editForm.closeTime.trim().toUpperCase(),
          status: editForm.status,
        }),
      });
      toast.success(res.message || `${editForm.marketName.toUpperCase()} updated.`);
      setEditMarket(null);
      onReload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update market.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMarket() {
    if (!deleteMarket) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ message?: string }>(`/api/v1/admin/markets/${deleteMarket.market_id}`, {
        method: 'DELETE',
      });
      toast.success(res.message || `${deleteMarket.market_name} deleted.`);
      setDeleteMarket(null);
      onReload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete market.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Markets &amp; Live Results</CardTitle>
            <CardDescription>Manage Day/Night schedules, inspect digit exposure, and settle results.</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={onReload}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
            </Button>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Market
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'day', 'night'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCat(cat)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    filterCat === cat
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                  }`}
                >
                  {cat === 'day' && <Sun className="h-3.5 w-3.5" aria-hidden="true" />}
                  {cat === 'night' && <Moon className="h-3.5 w-3.5" aria-hidden="true" />}
                  {cat === 'ALL' ? 'All Markets' : cat === 'day' ? 'Day' : 'Night'}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search market name..."
                className="h-10 rounded-full pl-10"
                aria-label="Filter markets"
              />
            </div>
          </div>

          <div className="w-full overflow-x-auto rounded-xl border border-[#444746]/40">
            <Table className="min-w-[740px]">
              <TableHeader>
                <TableRow className="border-[#444746]/50">
                  <TableHead className="whitespace-nowrap">Market</TableHead>
                  <TableHead className="whitespace-nowrap">Category</TableHead>
                  <TableHead className="whitespace-nowrap">Schedule (IST)</TableHead>
                  <TableHead className="whitespace-nowrap">Live Result</TableHead>
                  <TableHead className="whitespace-nowrap">Status</TableHead>
                  <TableHead className="w-[1%] whitespace-nowrap text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((m) => (
                  <TableRow key={m.market_id} className="border-[#444746]/40 align-middle">
                    <TableCell className="whitespace-nowrap font-semibold">{m.market_name}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge variant="outline" className="capitalize">
                        {m.category === 'day' ? (
                          <Sun className="h-3 w-3 text-amber-500" aria-hidden="true" />
                        ) : (
                          <Moon className="h-3 w-3 text-indigo-500" aria-hidden="true" />
                        )}
                        {m.category}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums text-xs text-muted-foreground">
                      {m.open_time} – {m.close_time}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <code className="inline-block rounded-md bg-muted px-2.5 py-1 font-mono text-xs font-bold tabular-nums">
                        {m.result}
                      </code>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <button type="button" onClick={() => toggleMarketStatus(m)} className="cursor-pointer">
                        <Badge variant={m.status === 'running' ? 'success' : 'secondary'}>
                          {m.status === 'running' ? 'Running' : 'Closed'}
                        </Badge>
                      </button>
                    </TableCell>
                    <TableCell className="w-[1%] whitespace-nowrap text-right">
                      <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-full px-3 text-xs font-semibold shrink-0"
                          onClick={() => openResultDrawer(m)}
                          title="Declare results & inspect live exposure"
                        >
                          <Trophy className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> Results
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-8 w-8 rounded-full shrink-0"
                          onClick={() => openEditDialog(m)}
                          aria-label={`Edit ${m.market_name}`}
                          title="Edit market"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-8 w-8 rounded-full shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
                          onClick={() => setDeleteMarket(m)}
                          aria-label={`Delete ${m.market_name}`}
                          title="Delete market"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No matching markets found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Add Market Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Market</DialogTitle>
            <DialogDescription>Configure market session hours in India Standard Time (IST).</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateMarket} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="mkt-name">Market Name</Label>
              <Input
                id="mkt-name"
                value={newMarket.marketName}
                onChange={(e) => setNewMarket({ ...newMarket, marketName: e.target.value })}
                placeholder="e.g. KALYAN MORNING"
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="mkt-cat">Category</Label>
                <Select
                  value={newMarket.category}
                  onValueChange={(val) => setNewMarket({ ...newMarket, category: val as 'day' | 'night' })}
                >
                  <SelectTrigger id="mkt-cat">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="day">Day Market</SelectItem>
                    <SelectItem value="night">Night Market</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mkt-open">Open Time</Label>
                <Input
                  id="mkt-open"
                  value={newMarket.openTime}
                  onChange={(e) => setNewMarket({ ...newMarket, openTime: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mkt-close">Close Time</Label>
                <Input
                  id="mkt-close"
                  value={newMarket.closeTime}
                  onChange={(e) => setNewMarket({ ...newMarket, closeTime: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="w-full sm:w-auto" disabled={busy}>
                {busy ? 'Creating...' : 'Create Market'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Market Modal */}
      <Dialog open={Boolean(editMarket)} onOpenChange={(open) => !open && setEditMarket(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Market</DialogTitle>
            <DialogDescription>
              Update market name, category, IST session hours, or status.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateMarket} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-mkt-name">Market Name</Label>
              <Input
                id="edit-mkt-name"
                value={editForm.marketName}
                onChange={(e) => setEditForm({ ...editForm, marketName: e.target.value })}
                placeholder="e.g. KALYAN MORNING"
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-mkt-cat">Category</Label>
                <Select
                  value={editForm.category}
                  onValueChange={(val) => setEditForm({ ...editForm, category: val as 'day' | 'night' })}
                >
                  <SelectTrigger id="edit-mkt-cat">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="day">Day Market</SelectItem>
                    <SelectItem value="night">Night Market</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-mkt-status">Status</Label>
                <Select
                  value={editForm.status}
                  onValueChange={(val) => setEditForm({ ...editForm, status: val as 'running' | 'closed' })}
                >
                  <SelectTrigger id="edit-mkt-status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="running">Running</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-mkt-open">Open Time (IST)</Label>
                <Input
                  id="edit-mkt-open"
                  value={editForm.openTime}
                  onChange={(e) => setEditForm({ ...editForm, openTime: e.target.value })}
                  placeholder="10:00 AM"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-mkt-close">Close Time (IST)</Label>
                <Input
                  id="edit-mkt-close"
                  value={editForm.closeTime}
                  onChange={(e) => setEditForm({ ...editForm, closeTime: e.target.value })}
                  placeholder="12:00 PM"
                  required
                />
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setEditMarket(null)}>
                Cancel
              </Button>
              <Button type="submit" className="w-full sm:w-auto" disabled={busy}>
                {busy ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Market Confirmation Modal */}
      <Dialog open={Boolean(deleteMarket)} onOpenChange={(open) => !open && setDeleteMarket(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {deleteMarket?.market_name}?</DialogTitle>
            <DialogDescription>
              This permanently removes <strong>{deleteMarket?.market_name}</strong> from the market list. Existing bid and result history remain in the database.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setDeleteMarket(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="w-full sm:w-auto"
              disabled={busy}
              onClick={handleDeleteMarket}
            >
              {busy ? 'Deleting...' : 'Delete Market'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Result Declaration + Live Exposure Modal */}
      <Dialog open={Boolean(resultMarket)} onOpenChange={(open) => !open && setResultMarket(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{resultMarket?.market_name} — Settlement &amp; Exposure</DialogTitle>
            <DialogDescription>
              Preview payouts and check live digit liability before committing wallet settlements.
            </DialogDescription>
          </DialogHeader>

          {exposure && (
            <div className="rounded-xl border border-border bg-muted/40 p-3.5 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
                  Live Pending Exposure ({exposure.pendingBidsCount} bids)
                </span>
                <span className="tabular-nums text-[#6DD58C]">
                  Total Stake: ₹{exposure.totalCollection}
                </span>
              </div>
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                {exposure.digitExposure.map((d) => (
                  <div key={d.digit} className="rounded-lg border border-border bg-card p-1.5 text-center">
                    <div className="font-mono text-xs font-bold">{d.digit}</div>
                    <div className="text-[10px] text-muted-foreground tabular-nums">O: ₹{d.openPayout}</div>
                    <div className="text-[10px] text-muted-foreground tabular-nums">C: ₹{d.closePayout}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="res-date">Result Date</Label>
              <Input
                id="res-date"
                type="date"
                value={resultForm.date}
                onChange={(e) => setResultForm({ ...resultForm, date: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="res-open">Open Pana (3 digits)</Label>
              <Input
                id="res-open"
                maxLength={3}
                inputMode="numeric"
                placeholder="e.g. 267"
                value={resultForm.openPanna}
                onChange={(e) => setResultForm({ ...resultForm, openPanna: e.target.value.replace(/\D/g, '') })}
                className="font-mono tracking-widest"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="res-close">Close Pana (optional for Open)</Label>
              <Input
                id="res-close"
                maxLength={3}
                inputMode="numeric"
                placeholder="e.g. 456"
                value={resultForm.closePanna}
                onChange={(e) => setResultForm({ ...resultForm, closePanna: e.target.value.replace(/\D/g, '') })}
                className="font-mono tracking-widest"
              />
            </div>
          </div>

          {preview && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                Simulated Result: <strong className="font-mono">{preview.result}</strong> ({preview.totalPendingBids}{' '}
                pending bids)
              </div>
              <div className="font-bold tabular-nums">
                Est. Winners: {preview.estimatedWinners} · Payout: ₹{preview.estimatedPayout}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="res-reason">Correction Reason (only required if correcting a settled result)</Label>
            <Input
              id="res-reason"
              placeholder="Reason for reversal & re-settlement"
              value={resultForm.reason}
              onChange={(e) => setResultForm({ ...resultForm, reason: e.target.value })}
            />
          </div>

          <div className="flex flex-col gap-3 border-t border-[#444746]/50 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" disabled={busy} onClick={() => handleResultAction('preview')}>
                Preview Payout
              </Button>
              <Button variant="outline" size="sm" disabled={busy} onClick={() => handleResultAction('reset')}>
                Reset Pending
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 sm:justify-end">
              <Button variant="secondary" size="sm" disabled={busy} onClick={() => handleResultAction('live_open')}>
                Publish Open
              </Button>
              <Button variant="success" size="sm" disabled={busy} onClick={() => handleResultAction('publish')}>
                Publish Final
              </Button>
              <Button variant="destructive" size="sm" disabled={busy} onClick={() => handleResultAction('correct_result')}>
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> Correct Result
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
