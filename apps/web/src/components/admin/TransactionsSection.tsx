import * as React from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import { CheckCircle2, Eye, Search, ShieldCheck, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiRequest } from '@/lib/api';
import { toast } from 'sonner';

export interface AdminTransaction {
  txn_id: number;
  req_code: string;
  user_phone: string;
  user_name: string;
  type: 'DEPOSIT' | 'WITHDRAW';
  method: string;
  amount: string;
  netAmount: string;
  utr_number: string | null;
  destination_masked: string | null;
  payout_reference: string | null;
  admin_note: string | null;
  status: string;
  screenshotUrl: string | null;
  created_at: string;
}

function statusBadgeVariant(status: string) {
  if (status === 'SUCCESS' || status === 'PAID') return 'success';
  if (status === 'REJECTED' || status === 'FAILED') return 'destructive';
  if (status === 'APPROVED' || status === 'PROCESSING') return 'default';
  return 'warning';
}

export function TransactionsSection({ mode }: { mode: 'DEPOSIT' | 'WITHDRAW' }) {
  const [rows, setRows] = React.useState<AdminTransaction[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<string>('PENDING');
  const [search, setSearch] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const [selected, setSelected] = React.useState<AdminTransaction | null>(null);
  const [revealedDest, setRevealedDest] = React.useState<Record<string, string> | null>(null);
  const [reason, setReason] = React.useState('');
  const [payoutRef, setPayoutRef] = React.useState('');
  const [transferConfirmed, setTransferConfirmed] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const loadRows = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        type: mode,
        status: statusFilter,
        search,
      });
      const res = await apiRequest<{ data: AdminTransaction[] }>(`/api/v1/admin/transactions?${qs.toString()}`);
      setRows(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load transactions.');
    } finally {
      setLoading(false);
    }
  }, [mode, statusFilter, search]);

  React.useEffect(() => {
    loadRows();
  }, [loadRows]);

  async function handleAction(action: 'REVEAL' | 'APPROVE' | 'REJECT' | 'PROCESS' | 'PAID' | 'FAIL') {
    if (!selected) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ data?: Record<string, string>; newStatus?: string }>(
        '/api/v1/admin/transactions/action',
        {
          method: 'POST',
          body: JSON.stringify({
            reqCode: selected.req_code,
            action,
            reason,
            payoutReference: payoutRef,
            transferConfirmed,
            expectedStatus: selected.status,
          }),
        }
      );
      if (action === 'REVEAL' && res.data) {
        setRevealedDest(res.data);
        toast.info('Payout destination revealed (logged in audit trail).');
      } else {
        toast.success(`Request ${selected.req_code} updated to ${res.newStatus}.`);
        setSelected(null);
        setRevealedDest(null);
        setReason('');
        setPayoutRef('');
        setTransferConfirmed(false);
        loadRows();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  const columns: ColumnDef<AdminTransaction>[] = [
    {
      accessorKey: 'req_code',
      header: 'Request ID',
      cell: ({ row }) => <code className="font-mono text-xs font-semibold">{row.original.req_code}</code>,
    },
    {
      accessorKey: 'user_name',
      header: 'Member',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-sm">{row.original.user_name}</div>
          <div className="text-xs text-muted-foreground tabular-nums">+91 {row.original.user_phone}</div>
        </div>
      ),
    },
    {
      accessorKey: 'amount',
      header: 'Amount',
      cell: ({ row }) => <span className="font-bold tabular-nums">₹{row.original.amount}</span>,
    },
    {
      id: 'reference',
      header: mode === 'DEPOSIT' ? 'UTR / Receipt' : 'Destination',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-muted-foreground">
          {mode === 'DEPOSIT' ? row.original.utr_number || '—' : row.original.destination_masked || '—'}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <Badge variant={statusBadgeVariant(row.original.status)}>{row.original.status}</Badge>,
    },
    {
      id: 'actions',
      header: 'Inspect',
      cell: ({ row }) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setSelected(row.original);
            setRevealedDest(null);
            setReason('');
            setPayoutRef(row.original.payout_reference || '');
            setTransferConfirmed(false);
          }}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Review
        </Button>
      ),
    },
  ];

  const table = useReactTable({ data: rows, columns, getCoreRowModel: getCoreRowModel() });

  const statusTabs =
    mode === 'DEPOSIT'
      ? ['PENDING', 'SUCCESS', 'REJECTED', 'ALL']
      : ['PENDING', 'IN_PROGRESS', 'PAID', 'REJECTED', 'FAILED', 'ALL'];

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>{mode === 'DEPOSIT' ? 'Deposit Verification Queue' : 'Withdrawal Payout Queue'}</CardTitle>
          <CardDescription>
            {mode === 'DEPOSIT'
              ? 'Verify UTR receipts and uploaded proofs before crediting member wallets.'
              : 'Review reserved withdrawals, inspect encrypted bank/UPI targets, and record payout references.'}
          </CardDescription>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search UTR, phone, ID..."
            className="h-10 rounded-full pl-10"
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {statusTabs.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === st ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>

        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((h) => (
                  <TableHead key={h.id}>
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                ))}
              </TableRow>
            ))}
            {!loading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns.length} className="text-center py-8 text-muted-foreground">
                  No {mode.toLowerCase()} requests in {statusFilter} state.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {selected?.type} — {selected?.req_code}
              </DialogTitle>
              <DialogDescription>
                {selected?.user_name} (+91 {selected?.user_phone}) · Amount ₹{selected?.amount}
              </DialogDescription>
            </DialogHeader>

            {selected?.screenshotUrl && (
              <div className="rounded-xl border border-border bg-muted/30 p-2 text-center">
                <img
                  src={selected.screenshotUrl}
                  alt="Deposit proof"
                  className="mx-auto max-h-64 rounded-lg object-contain"
                />
              </div>
            )}

            {selected?.type === 'WITHDRAW' && (
              <div className="rounded-2xl border border-[#444746]/70 bg-[#282A2C]/60 p-3.5 space-y-2.5 text-xs">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="font-semibold break-all">Masked Target: {selected.destination_masked}</span>
                  <Button type="button" size="sm" variant="outline" className="w-full sm:w-auto shrink-0" disabled={busy} onClick={() => handleAction('REVEAL')}>
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Reveal Full Details
                  </Button>
                </div>
                {revealedDest && (
                  <pre className="rounded-xl bg-[#1E1F20] p-2.5 font-mono text-xs overflow-x-auto">
                    {JSON.stringify(revealedDest, null, 2)}
                  </pre>
                )}
              </div>
            )}

            <div className="space-y-3">
              {selected?.type === 'WITHDRAW' && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="payout-ref">Bank / UPI Payout Reference</Label>
                    <Input
                      id="payout-ref"
                      value={payoutRef}
                      onChange={(e) => setPayoutRef(e.target.value)}
                      placeholder="IMPS / UPI transaction reference"
                    />
                  </div>
                  <label className="flex items-start gap-2.5 rounded-2xl border border-[#444746]/70 bg-[#282A2C]/60 p-3 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={transferConfirmed}
                      onChange={(e) => setTransferConfirmed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#A8C7FA]"
                    />
                    <span>I confirm the funds have been transferred before marking PAID</span>
                  </label>
                </>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="txn-reason">Admin Note / Rejection Reason</Label>
                <Input
                  id="txn-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Required for Reject / Fail"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                {selected?.status === 'PENDING' && (
                  <>
                    <Button variant="destructive" size="sm" disabled={busy} onClick={() => handleAction('REJECT')}>
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" /> Reject
                    </Button>
                    <Button variant="success" size="sm" disabled={busy} onClick={() => handleAction('APPROVE')}>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Approve
                    </Button>
                  </>
                )}
                {selected?.type === 'WITHDRAW' && (selected.status === 'APPROVED' || selected.status === 'PROCESSING') && (
                  <>
                    <Button variant="destructive" size="sm" disabled={busy} onClick={() => handleAction('FAIL')}>
                      Mark Failed &amp; Refund
                    </Button>
                    {selected.status === 'APPROVED' && (
                      <Button variant="outline" size="sm" disabled={busy} onClick={() => handleAction('PROCESS')}>
                        Mark Processing
                      </Button>
                    )}
                    <Button variant="success" size="sm" disabled={busy} onClick={() => handleAction('PAID')}>
                      Mark Paid
                    </Button>
                  </>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
