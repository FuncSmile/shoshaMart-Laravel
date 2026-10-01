import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    Check,
    CheckCircle,
    Clock,
    CreditCard,
    Download,
    Eye,
    Loader2,
    Printer,
    RotateCcw,
    Trash2,
    X,
} from 'lucide-react';
import { useMemo, useState, useEffect } from 'react';
import { OrderDetailSheet } from '@/components/order-detail-modal';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Pagination, SearchInput } from '@/components/ui/pagination';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
    printIndex as printOrdersIndex,
    invoice as ordersInvoice,
    bulkInvoice as ordersBulkInvoice,
    reject as ordersReject,
} from '@/routes/orders/index';

/** Statuses an admin has accepted — mirrors Order::ACCEPTED_STATUSES. */
const PRINTABLE_STATUSES = ['approved', 'paid', 'verified'];

/** Mirrors OrderController::BULK_INVOICE_LIMIT. */
const BULK_PRINT_LIMIT = 100;

interface Order {
    id: string;
    order_number: string;
    status: string;
    total_amount: number;
    nama_pemesan: string;
    jenis_pesanan: string;
    created_at: string;
    buyer: {
        username: string;
        branch_name: string;
    };
    tier: {
        name: string;
    };
    permissions: {
        can_edit: boolean;
        can_cancel: boolean;
        can_approve: boolean;
        can_reject: boolean;
    };
    is_printed: boolean;
    printed_at?: string;
}

function StatusBadge({ status }: { status: string }) {
    switch (status.toLowerCase()) {
        case 'approved':
            return (
                <Badge variant="outline" className="text-emerald-600 dark:text-emerald-400">
                    <CheckCircle /> Disetujui
                </Badge>
            );
        case 'pending':
            return (
                <Badge variant="outline" className="text-amber-600 dark:text-amber-400">
                    <Clock /> Menunggu
                </Badge>
            );
        case 'rejected':
            return (
                <Badge variant="outline" className="text-destructive">
                    <AlertCircle /> Ditolak
                </Badge>
            );
        case 'cancelled':
            return (
                <Badge variant="outline" className="text-muted-foreground">
                    Dibatalkan
                </Badge>
            );
        case 'paid':
            return (
                <Badge variant="outline" className="text-blue-600 dark:text-blue-400">
                    <CreditCard /> Sudah Bayar
                </Badge>
            );
        case 'verified':
            return (
                <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400">
                    <Check /> Lunas
                </Badge>
            );
        case 'trashed':
            return (
                <Badge variant="outline" className="text-destructive">
                    <Trash2 /> Terhapus
                </Badge>
            );
        default:
            return <Badge variant="outline">{status}</Badge>;
    }
}

export default function PrintOrderIndex() {
    const { orders, auth_role, filters, tiers, availableTypes } =
        usePage().props as any;
    const [searchQuery, setSearchQuery] = useState(filters.search || '');
    const [statusFilter, setStatusFilter] = useState(filters.status || 'ALL');
    const [jenisPesananFilter, setJenisPesananFilter] = useState(
        filters.jenis_pesanan || 'ALL',
    );
    const [startDate, setStartDate] = useState(filters.start_date || '');
    const [endDate, setEndDate] = useState(filters.end_date || '');
    const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
    const [isDetailOpen, setIsDetailOpen] = useState(false);
    const [rejectingOrder, setRejectingOrder] = useState<Order | null>(null);
    const [isBulkPrintOpen, setIsBulkPrintOpen] = useState(false);
    const [isReportModalOpen, setIsReportModalOpen] = useState(false);

    // Selection is keyed by order id and keeps the whole row, so the review
    // dialog can list every picked order even after paging away from it.
    const [selectedOrders, setSelectedOrders] = useState<Map<string, Order>>(
        new Map(),
    );

    const [reportData, setReportData] = useState({
        jenis_pesanan: 'ALL',
        tier_id: 'ALL',
        format: 'pdf',
        start_date: '',
        end_date: '',
    });

    const { data, setData, post, processing, reset } = useForm({
        reason: '',
    });

    useEffect(() => {
        const timer = setTimeout(() => {
            const currentFilters = {
                search: searchQuery,
                status: statusFilter,
                jenis_pesanan: jenisPesananFilter,
                start_date: startDate,
                end_date: endDate
            };

            const filtersChanged =
                searchQuery !== (filters.search || '') ||
                statusFilter !== (filters.status || 'ALL') ||
                jenisPesananFilter !== (filters.jenis_pesanan || 'ALL') ||
                startDate !== (filters.start_date || '') ||
                endDate !== (filters.end_date || '');

            if (filtersChanged) {
                router.get(printOrdersIndex.url(), currentFilters, {
                    preserveState: true,
                    preserveScroll: true,
                    replace: true
                });
            }
        }, 500);

        return () => clearTimeout(timer);
    }, [searchQuery, statusFilter, jenisPesananFilter, startDate, endDate, filters]);

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);
    };

    // --- Bulk print selection ---------------------------------------------
    // Only orders an admin has accepted can be invoiced; the backend enforces
    // the same rule, so an out-of-date row can never sneak into a batch.
    const isPrintable = (order: Order) => PRINTABLE_STATUSES.includes(order.status.toLowerCase());

    const pageOrders: Order[] = orders.data;
    const printablePageOrders = useMemo(() => pageOrders.filter(isPrintable), [pageOrders]);
    const selectedList = useMemo(() => Array.from(selectedOrders.values()), [selectedOrders]);
    const selectedTotal = useMemo(
        () => selectedList.reduce((acc, order) => acc + Number(order.total_amount), 0),
        [selectedList],
    );

    const selectedOnPage = printablePageOrders.filter(order => selectedOrders.has(order.id)).length;
    const allPageSelected = printablePageOrders.length > 0 && selectedOnPage === printablePageOrders.length;
    const pageCheckboxState: boolean | 'indeterminate' = allPageSelected
        ? true
        : (selectedOnPage > 0 ? 'indeterminate' : false);

    const overLimit = selectedList.length > BULK_PRINT_LIMIT;

    const toggleOrder = (order: Order, checked: boolean) => {
        setSelectedOrders(prev => {
            const next = new Map(prev);

            if (checked) {
                next.set(order.id, order);
            } else {
                next.delete(order.id);
            }

            return next;
        });
    };

    const togglePage = (checked: boolean) => {
        setSelectedOrders(prev => {
            const next = new Map(prev);

            printablePageOrders.forEach(order => {
                if (checked) {
                    next.set(order.id, order);
                } else {
                    next.delete(order.id);
                }
            });

            return next;
        });
    };

    const clearSelection = () => setSelectedOrders(new Map());

    const submitBulkPrint = () => {
        if (selectedList.length === 0 || overLimit) {
            return;
        }

        // A real form POST (not fetch) so the streamed PDF lands in a new tab.
        // Ids are sent one by one in the picked order — the PDF pages follow
        // that same order server-side.
        const form = document.createElement('form');

        form.method = 'POST';
        form.action = ordersBulkInvoice.url();
        form.target = '_blank';
        form.style.display = 'none';

        const addField = (name: string, value: string) => {
            const input = document.createElement('input');

            input.type = 'hidden';
            input.name = name;
            input.value = value;
            form.appendChild(input);
        };

        addField('_token', document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '');
        selectedList.forEach(order => addField('ids[]', order.id));

        document.body.appendChild(form);
        form.submit();
        setTimeout(() => form.remove(), 0);

        // Drop the selection right away: those orders are now printed, and a
        // stale tick box is the easiest way to print something twice.
        setIsBulkPrintOpen(false);
        clearSelection();
        setTimeout(() => router.reload({ only: ['orders'] }), 1500);
    };

    const handleReject = (e: React.FormEvent) => {
        e.preventDefault();

        if (rejectingOrder) {
            post(ordersReject.url(rejectingOrder.id), {
                onSuccess: () => {
                    setRejectingOrder(null);
                    reset();
                },
            });
        }
    };

    const printSingle = (order: Order) => {
        window.open(ordersInvoice.url(order.id), '_blank');
        setTimeout(() => router.reload({ only: ['orders'] }), 1000);
    };

    const hasActiveFilter = Boolean(
        searchQuery ||
            (statusFilter && statusFilter !== 'ALL') ||
            (jenisPesananFilter && jenisPesananFilter !== 'ALL') ||
            startDate ||
            endDate,
    );

    const resetFilters = () => {
        setSearchQuery('');
        setStatusFilter('ALL');
        setJenisPesananFilter('ALL');
        setStartDate('');
        setEndDate('');
    };

    const formatPrintedAt = (value?: string) =>
        value
            ? new Date(value).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
              })
            : 'Waktu tidak diketahui';

    const isSuperAdmin = auth_role === 'SUPERADMIN';

    return (
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:p-6">
            <Head title="Cetak Pesanan" />

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Cetak Pesanan
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Cetak invoice pesanan yang sudah disetujui, satu per
                        satu atau sekaligus.
                    </p>
                </div>

                {isSuperAdmin && (
                    <Button
                        variant="outline"
                        onClick={() => {
                            setReportData((prev) => ({
                                ...prev,
                                start_date: startDate,
                                end_date: endDate,
                            }));
                            setIsReportModalOpen(true);
                        }}
                    >
                        <Download /> Export laporan
                    </Button>
                )}
            </div>

            {/* Selection bar — appears only when something is ticked, so the
                printable batch is always visible before it is sent. */}
            {isSuperAdmin && selectedList.length > 0 && (
                <Card className="sticky top-4 z-30 py-4 shadow-md">
                    <CardContent className="flex flex-wrap items-center gap-3">
                        <div className="text-sm">
                            <span className="font-medium tabular-nums">
                                {selectedList.length} pesanan dipilih
                            </span>
                            <span className="text-muted-foreground">
                                {' '}
                                · Total {formatCurrency(selectedTotal)}
                            </span>
                        </div>

                        <div className="ml-auto flex items-center gap-2">
                            <Button variant="ghost" onClick={clearSelection}>
                                <X /> Bersihkan
                            </Button>
                            <Button
                                onClick={() => setIsBulkPrintOpen(true)}
                                disabled={overLimit}
                            >
                                <Printer /> Cetak {selectedList.length} invoice
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {isSuperAdmin && overLimit && (
                <Alert variant="destructive">
                    <AlertCircle />
                    <AlertTitle>Terlalu banyak pesanan dipilih</AlertTitle>
                    <AlertDescription>
                        Maksimal {BULK_PRINT_LIMIT} pesanan per sekali cetak.
                        Saat ini {selectedList.length} terpilih — kurangi dulu
                        sebelum mencetak.
                    </AlertDescription>
                </Alert>
            )}

            {/* Filter toolbar */}
            <Card>
                <CardContent className="flex flex-wrap items-end gap-x-4 gap-y-3">
                    <div className="grid min-w-56 flex-1 gap-2">
                        <Label htmlFor="filter-search">Cari</Label>
                        <SearchInput
                            value={searchQuery}
                            onChange={setSearchQuery}
                            placeholder="No. pesanan, pemesan, atau cabang"
                            className="max-w-none"
                        />
                    </div>

                    <div className="grid min-w-36 flex-1 gap-2">
                        <Label htmlFor="filter-status">Status</Label>
                        <Select
                            value={statusFilter}
                            onValueChange={setStatusFilter}
                        >
                            <SelectTrigger id="filter-status" className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Semua status</SelectItem>
                                <SelectItem value="PENDING">Menunggu</SelectItem>
                                <SelectItem value="APPROVED">
                                    Disetujui
                                </SelectItem>
                                <SelectItem value="paid">Sudah Bayar</SelectItem>
                                <SelectItem value="verified">Lunas</SelectItem>
                                <SelectItem value="REJECTED">Ditolak</SelectItem>
                                <SelectItem value="CANCELLED">
                                    Dibatalkan
                                </SelectItem>
                                {isSuperAdmin && (
                                    <SelectItem value="TRASHED">
                                        Tempat sampah
                                    </SelectItem>
                                )}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid min-w-36 flex-1 gap-2">
                        <Label htmlFor="filter-type">Jenis</Label>
                        <Select
                            value={jenisPesananFilter}
                            onValueChange={setJenisPesananFilter}
                        >
                            <SelectTrigger
                                id="filter-type"
                                className="w-full capitalize"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Semua jenis</SelectItem>
                                {(availableTypes as string[]).map((type) => (
                                    <SelectItem
                                        key={type}
                                        value={type}
                                        className="capitalize"
                                    >
                                        {type}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid shrink-0 gap-2">
                        <Label htmlFor="filter-start">Rentang tanggal</Label>
                        <div className="flex items-center gap-2">
                            <Input
                                id="filter-start"
                                type="date"
                                className="w-36"
                                value={startDate}
                                max={endDate || undefined}
                                onChange={(e) => setStartDate(e.target.value)}
                            />
                            <span className="text-sm text-muted-foreground">
                                —
                            </span>
                            <Input
                                id="filter-end"
                                type="date"
                                className="w-36"
                                aria-label="Sampai tanggal"
                                value={endDate}
                                min={startDate || undefined}
                                onChange={(e) => setEndDate(e.target.value)}
                            />
                        </div>
                    </div>

                    <Button
                        variant="ghost"
                        className="shrink-0"
                        onClick={resetFilters}
                        disabled={!hasActiveFilter}
                    >
                        <RotateCcw /> Reset
                    </Button>
                </CardContent>
            </Card>

            {/* Orders table */}
            <Card>
                <CardContent className="px-0">
                    {orders.data.length === 0 ? (
                        <Empty>
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <Printer />
                                </EmptyMedia>
                                <EmptyTitle>Tidak ada pesanan</EmptyTitle>
                                <EmptyDescription>
                                    {hasActiveFilter
                                        ? 'Tidak ada pesanan yang cocok dengan filter ini. Coba reset filter.'
                                        : 'Belum ada pesanan yang siap dicetak.'}
                                </EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    ) : (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        {isSuperAdmin && (
                                            <TableHead className="w-12">
                                                <Checkbox
                                                    checked={pageCheckboxState}
                                                    onCheckedChange={(value) =>
                                                        togglePage(
                                                            value === true,
                                                        )
                                                    }
                                                    disabled={
                                                        printablePageOrders.length ===
                                                        0
                                                    }
                                                    aria-label="Pilih semua pesanan di halaman ini"
                                                    title="Pilih semua pesanan yang dapat dicetak di halaman ini"
                                                />
                                            </TableHead>
                                        )}
                                        <TableHead>No. pesanan</TableHead>
                                        <TableHead>Cabang</TableHead>
                                        <TableHead>Buyer</TableHead>
                                        <TableHead>Jenis</TableHead>
                                        <TableHead>Status cetak</TableHead>
                                        <TableHead className="text-right">
                                            Total
                                        </TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">
                                            Aksi
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {orders.data.map((order: Order) => (
                                        <TableRow
                                            key={order.id}
                                            data-state={
                                                selectedOrders.has(order.id)
                                                    ? 'selected'
                                                    : undefined
                                            }
                                        >
                                            {isSuperAdmin && (
                                                <TableCell>
                                                    <Checkbox
                                                        checked={selectedOrders.has(
                                                            order.id,
                                                        )}
                                                        onCheckedChange={(
                                                            value,
                                                        ) =>
                                                            toggleOrder(
                                                                order,
                                                                value === true,
                                                            )
                                                        }
                                                        disabled={
                                                            !isPrintable(order)
                                                        }
                                                        aria-label={`Pilih pesanan ${order.order_number}`}
                                                        title={
                                                            isPrintable(order)
                                                                ? `Pilih pesanan ${order.order_number}`
                                                                : 'Hanya pesanan yang sudah disetujui yang bisa dicetak'
                                                        }
                                                    />
                                                </TableCell>
                                            )}
                                            <TableCell>
                                                <div className="font-mono text-xs">
                                                    {order.order_number}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {new Date(
                                                        order.created_at,
                                                    ).toLocaleDateString(
                                                        'id-ID',
                                                        {
                                                            day: 'numeric',
                                                            month: 'short',
                                                            year: 'numeric',
                                                        },
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {order.buyer.branch_name || '—'}
                                            </TableCell>
                                            <TableCell>
                                                <div>
                                                    {order.nama_pemesan ||
                                                        order.buyer.username}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {order.tier.name}
                                                </div>
                                            </TableCell>
                                            <TableCell className="capitalize">
                                                {order.jenis_pesanan}
                                            </TableCell>
                                            <TableCell>
                                                {order.is_printed ? (
                                                    <div>
                                                        <Badge
                                                            variant="outline"
                                                            className="text-emerald-600 dark:text-emerald-400"
                                                        >
                                                            <Printer /> Sudah
                                                            dicetak
                                                        </Badge>
                                                        <div className="mt-1 text-xs text-muted-foreground">
                                                            {formatPrintedAt(
                                                                order.printed_at,
                                                            )}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <Badge
                                                        variant="outline"
                                                        className="text-amber-600 dark:text-amber-400"
                                                    >
                                                        Belum dicetak
                                                    </Badge>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-right font-medium tabular-nums">
                                                {formatCurrency(
                                                    order.total_amount,
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    status={order.status}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center justify-end gap-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => {
                                                            setSelectedOrderId(
                                                                order.id,
                                                            );
                                                            setIsDetailOpen(
                                                                true,
                                                            );
                                                        }}
                                                    >
                                                        <Eye /> Detail
                                                    </Button>
                                                    {isSuperAdmin && (
                                                        <Button
                                                            size="sm"
                                                            onClick={() =>
                                                                printSingle(
                                                                    order,
                                                                )
                                                            }
                                                        >
                                                            <Printer /> Cetak
                                                        </Button>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}

                    <Pagination
                        links={orders.meta.links}
                        className="mt-0 mb-0 border-t px-6 py-4"
                    />
                </CardContent>
            </Card>

            {/* Detail Sheet */}
            <OrderDetailSheet
                open={isDetailOpen}
                onOpenChange={setIsDetailOpen}
                orderId={selectedOrderId}
                availableTypes={availableTypes as string[]}
                onReject={(order) => {
                    setIsDetailOpen(false); setRejectingOrder(order);
                }}
            />

            {/* Rejection */}
            <Dialog
                open={!!rejectingOrder}
                onOpenChange={(val) => !val && setRejectingOrder(null)}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Tolak pesanan</DialogTitle>
                        <DialogDescription>
                            Berikan alasan penolakan untuk pesanan{' '}
                            <span className="font-mono">
                                {rejectingOrder?.order_number}
                            </span>
                            . Alasan ini akan terlihat oleh buyer.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleReject} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="reason">Alasan penolakan</Label>
                            <Input
                                id="reason"
                                value={data.reason}
                                onChange={(e) =>
                                    setData('reason', e.target.value)
                                }
                                placeholder="Contoh: stok produk tidak tersedia"
                                required
                            />
                        </div>
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button type="button" variant="outline">
                                    Batal
                                </Button>
                            </DialogClose>
                            <Button
                                type="submit"
                                variant="destructive"
                                disabled={processing}
                            >
                                {processing && (
                                    <Loader2 className="animate-spin" />
                                )}
                                Konfirmasi penolakan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Bulk print review — lists every selected order so the operator
                confirms the exact batch before it is printed. */}
            <Dialog open={isBulkPrintOpen} onOpenChange={setIsBulkPrintOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>
                            Cetak {selectedList.length} invoice
                        </DialogTitle>
                        <DialogDescription>
                            Pesanan dicetak berurutan sesuai daftar ini, dan
                            otomatis ditandai sudah dicetak setelah PDF berhasil
                            dibuat.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="max-h-72 overflow-y-auto rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-10">#</TableHead>
                                    <TableHead>Pesanan</TableHead>
                                    <TableHead className="text-right">
                                        Total
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {selectedList.map((order, index) => (
                                    <TableRow key={order.id}>
                                        <TableCell className="text-muted-foreground tabular-nums">
                                            {index + 1}
                                        </TableCell>
                                        <TableCell>
                                            <div className="font-mono text-xs">
                                                {order.order_number}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {order.buyer.branch_name ||
                                                    order.buyer.username}{' '}
                                                · {order.jenis_pesanan}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="tabular-nums">
                                                {formatCurrency(
                                                    order.total_amount,
                                                )}
                                            </div>
                                            {order.is_printed && (
                                                <div className="text-xs text-amber-600 dark:text-amber-400">
                                                    Cetak ulang
                                                </div>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                            <TableFooter>
                                <TableRow>
                                    <TableCell colSpan={2}>
                                        Total {selectedList.length} pesanan
                                    </TableCell>
                                    <TableCell className="text-right font-medium tabular-nums">
                                        {formatCurrency(selectedTotal)}
                                    </TableCell>
                                </TableRow>
                            </TableFooter>
                        </Table>
                    </div>

                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline">Batal</Button>
                        </DialogClose>
                        <Button onClick={submitBulkPrint}>
                            <Printer /> Cetak sekarang
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Export report */}
            <Dialog
                open={isReportModalOpen}
                onOpenChange={setIsReportModalOpen}
            >
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Export laporan pesanan</DialogTitle>
                        <DialogDescription>
                            Pilih cakupan data dan format laporan yang ingin
                            dibuat.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="report-type">
                                    Jenis pesanan
                                </Label>
                                <Select
                                    value={reportData.jenis_pesanan}
                                    onValueChange={(val) =>
                                        setReportData((prev) => ({
                                            ...prev,
                                            jenis_pesanan: val,
                                        }))
                                    }
                                >
                                    <SelectTrigger
                                        id="report-type"
                                        className="w-full capitalize"
                                    >
                                        <SelectValue placeholder="Pilih jenis" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ALL">
                                            Semua jenis
                                        </SelectItem>
                                        {(availableTypes as string[]).map(
                                            (type) => (
                                                <SelectItem
                                                    key={type}
                                                    value={type}
                                                    className="capitalize"
                                                >
                                                    {type}
                                                </SelectItem>
                                            ),
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="report-tier">Tier</Label>
                                <Select
                                    value={reportData.tier_id}
                                    onValueChange={(val) =>
                                        setReportData((prev) => ({
                                            ...prev,
                                            tier_id: val,
                                        }))
                                    }
                                >
                                    <SelectTrigger
                                        id="report-tier"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Pilih tier" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ALL">
                                            Semua tier
                                        </SelectItem>
                                        {tiers?.map((tier: any) => (
                                            <SelectItem
                                                key={tier.id}
                                                value={tier.id}
                                            >
                                                {tier.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="report-start">
                                    Tanggal mulai
                                </Label>
                                <Input
                                    id="report-start"
                                    type="date"
                                    value={reportData.start_date}
                                    max={reportData.end_date || undefined}
                                    onChange={(e) =>
                                        setReportData((prev) => ({
                                            ...prev,
                                            start_date: e.target.value,
                                        }))
                                    }
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="report-end">
                                    Tanggal selesai
                                </Label>
                                <Input
                                    id="report-end"
                                    type="date"
                                    value={reportData.end_date}
                                    min={reportData.start_date || undefined}
                                    onChange={(e) =>
                                        setReportData((prev) => ({
                                            ...prev,
                                            end_date: e.target.value,
                                        }))
                                    }
                                />
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label>Format laporan</Label>
                            <ToggleGroup
                                type="single"
                                variant="outline"
                                value={reportData.format}
                                onValueChange={(val) =>
                                    val &&
                                    setReportData((prev) => ({
                                        ...prev,
                                        format: val,
                                    }))
                                }
                                className="w-full"
                            >
                                <ToggleGroupItem
                                    value="pdf"
                                    className="flex-1"
                                    aria-label="Format PDF"
                                >
                                    PDF
                                </ToggleGroupItem>
                                <ToggleGroupItem
                                    value="excel"
                                    className="flex-1"
                                    aria-label="Format Excel"
                                >
                                    Excel
                                </ToggleGroupItem>
                            </ToggleGroup>
                            <p className="text-sm text-muted-foreground">
                                {reportData.format === 'pdf'
                                    ? 'Tabel pesanan, satu halaman per cabang.'
                                    : 'Data pesanan, satu sheet per cabang.'}
                            </p>
                        </div>
                    </div>

                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline">Batal</Button>
                        </DialogClose>
                        <Button
                            onClick={() => {
                                const url = new URL(
                                    window.location.origin + '/orders-report',
                                );
                                url.searchParams.append(
                                    'format',
                                    reportData.format,
                                );
                                url.searchParams.append(
                                    'jenis_pesanan',
                                    reportData.jenis_pesanan,
                                );
                                url.searchParams.append(
                                    'tier_id',
                                    reportData.tier_id,
                                );

                                if (reportData.start_date) {
                                    url.searchParams.append(
                                        'start_date',
                                        reportData.start_date,
                                    );
                                }

                                if (reportData.end_date) {
                                    url.searchParams.append(
                                        'end_date',
                                        reportData.end_date,
                                    );
                                }

                                window.open(url.toString(), '_blank');
                                setIsReportModalOpen(false);
                            }}
                        >
                            <Download /> Buat laporan
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

PrintOrderIndex.layout = {
    breadcrumbs: [
        {
            title: 'Cetak Pesanan',
            href: printOrdersIndex.url(),
        },
    ],
};
