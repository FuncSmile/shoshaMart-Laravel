import { Head, usePage, router, useForm } from '@inertiajs/react';
import {
    ShoppingCart, Eye, CheckCircle, XCircle, Loader2, Package, Clock,
    AlertCircle, Trash2, Search, Minus, Plus, Tag, CreditCard, Pencil, Check, X,
    ChevronDown, Download, MoreHorizontal, RotateCcw
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { OrderDetailSheet } from '@/components/order-detail-modal';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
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
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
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
import { index as ordersIndex, approve as ordersApprove, reject as ordersReject, cancel as ordersCancel, destroy as ordersDestroy, restore as ordersRestore, restoreCancelled as ordersRestoreCancelled, markAsPaid } from '@/routes/orders/index';

interface StockWarning {
    product_name: string;
    stock: number;
    quantity: number;
}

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
    is_trashed?: boolean;
    deleted_at?: string;
    stock_warnings?: StockWarning[];
}

export default function OrderIndex() {
    const { orders, auth_role, filters, buyers, tiers, availableTypes, orderTypes, flash, errors: pageErrors } = usePage().props as any;
    const [searchQuery, setSearchQuery] = useState(filters.search || '');
    const [statusFilter, setStatusFilter] = useState(filters.status || 'ALL');
    const [jenisPesananFilter, setJenisPesananFilter] = useState(filters.jenis_pesanan || 'ALL');
    const [startDate, setStartDate] = useState(filters.start_date || '');
    const [endDate, setEndDate] = useState(filters.end_date || '');
    const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
    const [isDetailOpen, setIsDetailOpen] = useState(false);
    const [rejectingOrder, setRejectingOrder] = useState<Order | null>(null);
    const [approvingOrder, setApprovingOrder] = useState<Order | null>(null);
    const [isApproving, setIsApproving] = useState(false);
    const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);
    const [isReportModalOpen, setIsReportModalOpen] = useState(false);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isTypesModalOpen, setIsTypesModalOpen] = useState(false);
    const [editingType, setEditingType] = useState<any>(null);
    const [availableProducts, setAvailableProducts] = useState<any[]>([]);
    const [confirmAction, setConfirmAction] = useState<{
        title: string;
        description: string;
        confirmLabel: string;
        run: () => void;
    } | null>(null);



    const [reportData, setReportData] = useState({
        jenis_pesanan: 'ALL',
        tier_id: 'ALL',
        format: 'pdf',
        start_date: '',
        end_date: ''
    });

    const { data, setData, post, processing, reset } = useForm({
        reason: '',
    });

    const typeForm = useForm({
        name: '',
    });

    const createOrderForm = useForm({
        buyer_id: '',
        nama_pemesan: '',
        jenis_pesanan: (availableTypes?.[0] as string) || '',
        created_at: new Date().toISOString().split('T')[0],
        items: [] as { product_id: string, quantity: number, name?: string, sku?: string, price?: number }[]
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
                router.get(ordersIndex.url(), currentFilters, {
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

    const getStatusBadge = (status: string) => {
        switch (status.toLowerCase()) {
            case 'approved': return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20"><CheckCircle className="w-3 h-3 mr-1" /> Disetujui</Badge>;
            case 'pending': return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20"><Clock className="w-3 h-3 mr-1" /> Menunggu</Badge>;
            case 'rejected': return <Badge className="bg-destructive/10 text-destructive border-destructive/20"><AlertCircle className="w-3 h-3 mr-1" /> Ditolak</Badge>;
            case 'cancelled': return <Badge variant="outline" className="opacity-50 italic">Dibatalkan</Badge>;
            case 'paid': return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20"><CreditCard className="w-3 h-3 mr-1" /> Sudah Bayar</Badge>;
            case 'verified': return <Badge className="bg-indigo-500/10 text-indigo-500 border-indigo-500/20"><Check className="w-3 h-3 mr-1" /> Lunas</Badge>;
            case 'trashed': return <Badge variant="destructive" className="bg-destructive/10 text-destructive border-destructive/20"><Trash2 className="w-3 h-3 mr-1" /> Terhapus</Badge>;
            default: return <Badge variant="outline">{status}</Badge>;
        }
    };

    const confirmApprove = () => {
        if (!approvingOrder) {
return;
}

        setIsApproving(true);
        router.post(ordersApprove.url(approvingOrder.id), {}, {
            preserveScroll: true,
            onFinish: () => {
                setIsApproving(false);
                setApprovingOrder(null);
            },
        });
    };

    const askCancel = (order: Order) => {
        setConfirmAction({
            title: 'Batalkan pesanan ini?',
            description: `Pesanan ${order.order_number} akan dibatalkan. Tindakan ini tidak dapat diurungkan.`,
            confirmLabel: 'Batalkan pesanan',
            run: () => router.patch(ordersCancel.url(order.id)),
        });
    };

    const handleDelete = (id: string) => {
        router.delete(ordersDestroy.url(id), {
            onSuccess: () => setDeletingOrder(null),
        });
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

    const askMarkAsPaid = (order: Order) => {
        setConfirmAction({
            title: 'Tandai lunas?',
            description: `Pesanan ${order.order_number} akan ditandai LUNAS secara manual.`,
            confirmLabel: 'Tandai lunas',
            run: () => router.post(markAsPaid.url(order.id)),
        });
    };
    const askRestore = (order: Order) => {
        setConfirmAction({
            title: 'Pulihkan pesanan?',
            description: `Pesanan ${order.order_number} akan dikembalikan dari tempat sampah.`,
            confirmLabel: 'Pulihkan',
            run: () => router.post(ordersRestore.url(order.id)),
        });
    };

    const askRestoreCancelled = (order: Order) => {
        setConfirmAction({
            title: 'Aktifkan kembali pesanan?',
            description: `Status pesanan ${order.order_number} akan kembali menjadi PENDING.`,
            confirmLabel: 'Aktifkan',
            run: () => router.post(ordersRestoreCancelled.url(order.id)),
        });
    };

    const hasActiveFilter = Boolean(
        searchQuery ||
            (statusFilter && statusFilter !== 'ALL') ||
            (jenisPesananFilter && jenisPesananFilter !== 'ALL') ||
            startDate ||
            endDate,
    );

    const hasRowActions = (order: Order) =>
        order.is_trashed ||
        order.permissions.can_approve ||
        order.permissions.can_reject ||
        order.permissions.can_cancel ||
        auth_role === 'SUPERADMIN';

    const previewTotal = useMemo(() => {
        return createOrderForm.data.items.reduce((acc, item) => acc + (item.price || 0) * item.quantity, 0);
    }, [createOrderForm.data.items]);

    const [productSearchQuery, setProductSearchQuery] = useState('');
    const filteredSearchProducts = useMemo(() => {
        if (!productSearchQuery) {
            return [];
        }

        return availableProducts.filter(p =>
            p.name.toLowerCase().includes(productSearchQuery.toLowerCase()) ||
            p.sku.toLowerCase().includes(productSearchQuery.toLowerCase())
        ).slice(0, 5);
    }, [productSearchQuery, availableProducts]);

    const getProductTierPrice = (product: any, tierId: string | null) => {
        if (!tierId) {
return product.base_price;
}

        const tierPrice = product.tier_prices?.find((tp: any) => tp.tier_id === tierId);

        return tierPrice ? tierPrice.price : product.base_price;
    };

    // Update prices when buyer changes
    useEffect(() => {
        if (createOrderForm.data.buyer_id) {
            const buyer = buyers.find((b: any) => b.id === createOrderForm.data.buyer_id);

            if (buyer && createOrderForm.data.items.length > 0) {
                const updatedItems = createOrderForm.data.items.map(item => {
                    const product = availableProducts.find(p => p.id === item.product_id);

                    if (product) {
                        return { ...item, price: getProductTierPrice(product, buyer.tier_id) };
                    }

                    return item;
                });
                createOrderForm.setData('items', updatedItems);
            }
        }
    }, [createOrderForm.data.buyer_id, availableProducts, buyers]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:p-6">
            <Head title="Manajemen Pesanan" />

            {/* Feedback banner: without this, failed actions look like nothing happened */}
            {flash?.message && (
                <Alert>
                    <CheckCircle />
                    <AlertDescription>{flash.message}</AlertDescription>
                </Alert>
            )}
            {(flash?.error ||
                (pageErrors && Object.keys(pageErrors).length > 0)) && (
                <Alert variant="destructive">
                    <AlertCircle />
                    <AlertDescription>
                        <div className="space-y-1">
                            {flash?.error && <p>{flash.error}</p>}
                            {pageErrors &&
                                Object.values(pageErrors).map((msg, i) => (
                                    <p key={i}>{String(msg)}</p>
                                ))}
                        </div>
                    </AlertDescription>
                </Alert>
            )}

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Manajemen Pesanan
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Pantau dan proses pesanan dari seluruh jaringan Shosha
                        Mart.
                    </p>
                </div>

                {auth_role === 'SUPERADMIN' && (
                    <div className="flex items-center gap-2">
                        <Button
                            onClick={() => {
                                setIsCreateModalOpen(true);

                                if (availableProducts.length === 0) {
                                    fetch('/api/products')
                                        .then((res) => res.json())
                                        .then(setAvailableProducts);
                                }
                            }}
                        >
                            <Plus /> Tambah pesanan
                        </Button>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline">
                                    Lainnya <ChevronDown />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                                <DropdownMenuItem
                                    onSelect={() => {
                                        setReportData((prev) => ({
                                            ...prev,
                                            start_date: startDate,
                                            end_date: endDate,
                                        }));
                                        setIsReportModalOpen(true);
                                    }}
                                >
                                    <Download /> Export laporan
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onSelect={() => setIsTypesModalOpen(true)}
                                >
                                    <Tag /> Pengaturan jenis
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                )}
            </div>

            <Card>
                <CardContent className="flex flex-wrap items-end gap-x-4 gap-y-3">
                    <div className="grid min-w-56 flex-1 gap-2">
                        <Label htmlFor="order-search">Cari</Label>
                        <SearchInput
                            value={searchQuery}
                            onChange={setSearchQuery}
                            placeholder="No. pesanan, pemesan, atau cabang"
                        />
                    </div>

                    <div className="grid min-w-36 flex-1 gap-2">
                        <Label htmlFor="order-status">Status</Label>
                        <Select
                            value={statusFilter}
                            onValueChange={setStatusFilter}
                        >
                            <SelectTrigger
                                id="order-status"
                                className="w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">
                                    Semua status
                                </SelectItem>
                                <SelectItem value="PENDING">
                                    Menunggu
                                </SelectItem>
                                <SelectItem value="APPROVED">
                                    Disetujui
                                </SelectItem>
                                <SelectItem value="REJECTED">
                                    Ditolak
                                </SelectItem>
                                <SelectItem value="CANCELLED">
                                    Dibatalkan
                                </SelectItem>
                                <SelectItem value="paid">
                                    Sudah Bayar
                                </SelectItem>
                                <SelectItem value="verified">Lunas</SelectItem>
                                {auth_role === 'SUPERADMIN' && (
                                    <SelectItem value="TRASHED">
                                        Terhapus
                                    </SelectItem>
                                )}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid min-w-40 flex-1 gap-2">
                        <Label htmlFor="order-type">Jenis</Label>
                        <Select
                            value={jenisPesananFilter}
                            onValueChange={setJenisPesananFilter}
                        >
                            <SelectTrigger id="order-type" className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Semua jenis</SelectItem>
                                {availableTypes?.map((type: string) => (
                                    <SelectItem key={type} value={type}>
                                        {type}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid shrink-0 gap-2">
                        <Label htmlFor="order-start">Rentang tanggal</Label>
                        <div className="flex items-center gap-2">
                            <Input
                                id="order-start"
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
                                id="order-end"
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
                        className="ml-auto shrink-0"
                        onClick={() => {
                            setSearchQuery('');
                            setStatusFilter('ALL');
                            setJenisPesananFilter('ALL');
                            setStartDate('');
                            setEndDate('');
                        }}
                        disabled={!hasActiveFilter}
                    >
                        <RotateCcw /> Reset
                    </Button>
                </CardContent>
            </Card>

            <Card>
                <CardContent className="p-0">
                    {orders.data.length === 0 ? (
                        <Empty className="py-12">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <Package />
                                </EmptyMedia>
                                <EmptyTitle>Tidak ada pesanan</EmptyTitle>
                                <EmptyDescription>
                                    Belum ada pesanan yang cocok dengan filter
                                    saat ini.
                                </EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    ) : (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="pl-6">
                                            No. pesanan
                                        </TableHead>
                                        <TableHead>Pemesan</TableHead>
                                        <TableHead>Cabang</TableHead>
                                        <TableHead>Tier</TableHead>
                                        <TableHead>Jenis</TableHead>
                                        <TableHead>Tanggal</TableHead>
                                        <TableHead className="text-right">
                                            Total
                                        </TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="pr-6 text-right">
                                            Aksi
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {orders.data.map((order: Order) => (
                                        <TableRow key={order.id}>
                                            <TableCell className="pl-6 font-mono text-xs whitespace-nowrap text-muted-foreground">
                                                <div className="flex items-center gap-1.5">
                                                    {order.order_number}
                                                    {order.is_printed ? (
                                                        <span title="Sudah dicetak">
                                                            <CheckCircle className="size-3.5 text-emerald-500" />
                                                        </span>
                                                    ) : (
                                                        order.status ===
                                                            'APPROVED' && (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-amber-500/20 bg-amber-500/10 text-[10px] text-amber-600 dark:text-amber-400"
                                                            >
                                                                Belum cetak
                                                            </Badge>
                                                        )
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="font-medium whitespace-nowrap">
                                                {order.nama_pemesan ||
                                                    order.buyer.username}
                                            </TableCell>
                                            <TableCell className="whitespace-nowrap text-muted-foreground">
                                                {order.buyer.branch_name || '—'}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="secondary">
                                                    {order.tier.name}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="whitespace-nowrap text-muted-foreground capitalize">
                                                {order.jenis_pesanan}
                                            </TableCell>
                                            <TableCell className="whitespace-nowrap text-muted-foreground">
                                                {new Date(
                                                    order.created_at,
                                                ).toLocaleDateString('id-ID', {
                                                    day: 'numeric',
                                                    month: 'short',
                                                    year: 'numeric',
                                                })}
                                            </TableCell>
                                            <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                                                {formatCurrency(
                                                    order.total_amount,
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {order.is_trashed
                                                    ? getStatusBadge('trashed')
                                                    : getStatusBadge(
                                                          order.status,
                                                      )}
                                            </TableCell>
                                            <TableCell className="pr-6 text-right">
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

                                                    {hasRowActions(order) && (
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger
                                                                asChild
                                                            >
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    aria-label={`Aksi untuk ${order.order_number}`}
                                                                >
                                                                    <MoreHorizontal />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                {order.is_trashed ? (
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            askRestore(
                                                                                order,
                                                                            )
                                                                        }
                                                                    >
                                                                        <CheckCircle />{' '}
                                                                        Pulihkan
                                                                    </DropdownMenuItem>
                                                                ) : (
                                                                    <>
                                                                        {order
                                                                            .permissions
                                                                            .can_approve && (
                                                                            <DropdownMenuItem
                                                                                onSelect={() =>
                                                                                    setApprovingOrder(
                                                                                        order,
                                                                                    )
                                                                                }
                                                                            >
                                                                                <CheckCircle />{' '}
                                                                                Setujui
                                                                            </DropdownMenuItem>
                                                                        )}
                                                                        {order
                                                                            .permissions
                                                                            .can_reject && (
                                                                            <DropdownMenuItem
                                                                                onSelect={() =>
                                                                                    setRejectingOrder(
                                                                                        order,
                                                                                    )
                                                                                }
                                                                            >
                                                                                <XCircle />{' '}
                                                                                Tolak
                                                                            </DropdownMenuItem>
                                                                        )}
                                                                        {order.status ===
                                                                            'APPROVED' &&
                                                                            auth_role ===
                                                                                'SUPERADMIN' && (
                                                                                <DropdownMenuItem
                                                                                    onSelect={() =>
                                                                                        askMarkAsPaid(
                                                                                            order,
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    <CreditCard />{' '}
                                                                                    Bayar
                                                                                    lunas
                                                                                </DropdownMenuItem>
                                                                            )}
                                                                        {order.status ===
                                                                            'CANCELLED' &&
                                                                            auth_role ===
                                                                                'SUPERADMIN' && (
                                                                                <DropdownMenuItem
                                                                                    onSelect={() =>
                                                                                        askRestoreCancelled(
                                                                                            order,
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    <RotateCcw />{' '}
                                                                                    Aktifkan
                                                                                    kembali
                                                                                </DropdownMenuItem>
                                                                            )}
                                                                        {order
                                                                            .permissions
                                                                            .can_cancel && (
                                                                            <DropdownMenuItem
                                                                                variant="destructive"
                                                                                onSelect={() =>
                                                                                    askCancel(
                                                                                        order,
                                                                                    )
                                                                                }
                                                                            >
                                                                                <XCircle />{' '}
                                                                                Batalkan
                                                                            </DropdownMenuItem>
                                                                        )}
                                                                        {auth_role ===
                                                                            'SUPERADMIN' && (
                                                                            <DropdownMenuItem
                                                                                variant="destructive"
                                                                                onSelect={() =>
                                                                                    setDeletingOrder(
                                                                                        order,
                                                                                    )
                                                                                }
                                                                            >
                                                                                <Trash2 />{' '}
                                                                                Hapus
                                                                            </DropdownMenuItem>
                                                                        )}
                                                                    </>
                                                                )}
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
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
                        className="border-t px-6 py-4"
                    />
                </CardContent>
            </Card>

            {/* Konfirmasi aksi baris — menggantikan window.confirm() bawaan browser */}
            <AlertDialog
                open={confirmAction !== null}
                onOpenChange={(open) => !open && setConfirmAction(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {confirmAction?.title}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {confirmAction?.description}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Batal</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => {
                                confirmAction?.run();
                                setConfirmAction(null);
                            }}
                        >
                            {confirmAction?.confirmLabel ?? 'Lanjutkan'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Detail Sheet */}
            <OrderDetailSheet
                open={isDetailOpen}
                onOpenChange={setIsDetailOpen}
                orderId={selectedOrderId}
                availableTypes={availableTypes as string[]}
                onReject={(order) => {
                    setIsDetailOpen(false); setRejectingOrder(order);
                }}
                onApprove={(order) => setApprovingOrder(order)}
            />

            {/* Approval — warns when approving will push stock negative */}
            <AlertDialog
                open={!!approvingOrder}
                onOpenChange={(val) =>
                    !val && !isApproving && setApprovingOrder(null)
                }
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Setujui pesanan ini?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Pesanan {approvingOrder?.order_number} dari{' '}
                            {approvingOrder?.buyer.username}. Stok produk akan
                            langsung dipotong setelah disetujui.
                        </AlertDialogDescription>
                    </AlertDialogHeader>

                    {approvingOrder?.stock_warnings &&
                        approvingOrder.stock_warnings.length > 0 && (
                            <div className="space-y-3">
                                <Alert variant="destructive">
                                    <AlertCircle />
                                    <AlertTitle>
                                        Stok tidak mencukupi
                                    </AlertTitle>
                                    <AlertDescription>
                                        Produk berikut akan menjadi stok minus
                                        jika pesanan ini tetap disetujui.
                                    </AlertDescription>
                                </Alert>
                                <div className="max-h-56 overflow-y-auto rounded-md border">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Produk</TableHead>
                                                <TableHead className="text-right">
                                                    Stok
                                                </TableHead>
                                                <TableHead className="text-right">
                                                    Diminta
                                                </TableHead>
                                                <TableHead className="text-right">
                                                    Sisa
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {approvingOrder.stock_warnings.map(
                                                (warning, i) => (
                                                    <TableRow key={i}>
                                                        <TableCell>
                                                            {
                                                                warning.product_name
                                                            }
                                                        </TableCell>
                                                        <TableCell className="text-right tabular-nums">
                                                            {warning.stock}
                                                        </TableCell>
                                                        <TableCell className="text-right tabular-nums">
                                                            {warning.quantity}
                                                        </TableCell>
                                                        <TableCell className="text-right font-medium tabular-nums text-destructive">
                                                            {warning.stock -
                                                                warning.quantity}
                                                        </TableCell>
                                                    </TableRow>
                                                ),
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            </div>
                        )}

                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isApproving}>
                            Batal
                        </AlertDialogCancel>
                        <AlertDialogAction
                            disabled={isApproving}
                            onClick={(e) => {
                                e.preventDefault();
                                confirmApprove();
                            }}
                        >
                            {isApproving ? (
                                <Loader2 className="animate-spin" />
                            ) : (
                                <CheckCircle />
                            )}
                            {approvingOrder?.stock_warnings?.length
                                ? 'Setujui walau stok minus'
                                : 'Setujui'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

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
                                onChange={(e) => setData('reason', e.target.value)}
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

            {/* Permanent deletion */}
            <AlertDialog
                open={!!deletingOrder}
                onOpenChange={(val) => !val && setDeletingOrder(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Hapus pesanan permanen?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Tindakan ini tidak dapat dibatalkan. Pesanan akan
                            dihapus dari sistem beserta seluruh itemnya.
                        </AlertDialogDescription>
                    </AlertDialogHeader>

                    <div className="rounded-md border text-sm">
                        <div className="flex items-center justify-between gap-4 px-4 py-3">
                            <span className="text-muted-foreground">
                                No. pesanan
                            </span>
                            <span className="font-mono">
                                {deletingOrder?.order_number}
                            </span>
                        </div>
                        <Separator />
                        <div className="flex items-center justify-between gap-4 px-4 py-3">
                            <span className="text-muted-foreground">
                                Total tagihan
                            </span>
                            <span className="font-medium tabular-nums">
                                {deletingOrder
                                    ? formatCurrency(deletingOrder.total_amount)
                                    : '—'}
                            </span>
                        </div>
                    </div>

                    <AlertDialogFooter>
                        <AlertDialogCancel>Batal</AlertDialogCancel>
                        <AlertDialogAction
                            className={buttonVariants({
                                variant: 'destructive',
                            })}
                            onClick={() =>
                                deletingOrder && handleDelete(deletingOrder.id)
                            }
                        >
                            <Trash2 /> Hapus permanen
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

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
                                        className="w-full"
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

            {/* Create order */}
            <Dialog
                open={isCreateModalOpen}
                onOpenChange={(val) => {
                    setIsCreateModalOpen(val);

                    if (!val) {
                        createOrderForm.reset();
                        setProductSearchQuery('');
                    }
                }}
            >
                <DialogContent className="flex h-[92dvh] flex-col gap-0 p-0 sm:max-w-3xl lg:max-w-5xl">
                    <DialogHeader className="border-b p-6">
                        <DialogTitle>Tambah pesanan</DialogTitle>
                        <DialogDescription>
                            Pesanan yang dibuat manual masuk dengan status
                            PENDING dan masih perlu disetujui sebelum menjadi
                            invoice.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid flex-1 gap-4 overflow-y-auto p-6 lg:grid-cols-[320px_1fr] lg:items-start">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">
                                    Detail transaksi
                                </CardTitle>
                                <CardDescription>
                                    Tujuan dan waktu pesanan.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="grid gap-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="create-buyer">
                                        Cabang tujuan
                                    </Label>
                                    <Select
                                        value={createOrderForm.data.buyer_id}
                                        onValueChange={(val) =>
                                            createOrderForm.setData(
                                                'buyer_id',
                                                val,
                                            )
                                        }
                                    >
                                        <SelectTrigger
                                            id="create-buyer"
                                            className="w-full"
                                        >
                                            <SelectValue placeholder="Pilih cabang" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {buyers?.map((b: any) => (
                                                <SelectItem
                                                    key={b.id}
                                                    value={b.id}
                                                >
                                                    {b.branch_name || b.username}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="create-name">
                                        Nama pemesan
                                    </Label>
                                    <Input
                                        id="create-name"
                                        value={
                                            createOrderForm.data.nama_pemesan
                                        }
                                        onChange={(e) =>
                                            createOrderForm.setData(
                                                'nama_pemesan',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: Bpk. Slamet"
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="create-type">
                                        Jenis pesanan
                                    </Label>
                                    <Select
                                        value={
                                            createOrderForm.data.jenis_pesanan
                                        }
                                        onValueChange={(val) =>
                                            createOrderForm.setData(
                                                'jenis_pesanan',
                                                val,
                                            )
                                        }
                                    >
                                        <SelectTrigger
                                            id="create-type"
                                            className="w-full capitalize"
                                        >
                                            <SelectValue placeholder="Pilih jenis" />
                                        </SelectTrigger>
                                        <SelectContent>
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
                                    <Label htmlFor="create-date">
                                        Tanggal pesanan
                                    </Label>
                                    <Input
                                        id="create-date"
                                        type="date"
                                        value={createOrderForm.data.created_at}
                                        onChange={(e) =>
                                            createOrderForm.setData(
                                                'created_at',
                                                e.target.value,
                                            )
                                        }
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">
                                    Item pesanan
                                </CardTitle>
                                <CardDescription>
                                    {createOrderForm.data.items.length} item
                                    dipilih. Harga mengikuti tier cabang dan
                                    masih bisa disesuaikan.
                                </CardDescription>
                            </CardHeader>

                            <CardContent>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        className="pl-9"
                                        placeholder={
                                            createOrderForm.data.buyer_id
                                                ? 'Cari nama produk atau SKU'
                                                : 'Pilih cabang terlebih dahulu'
                                        }
                                        value={productSearchQuery}
                                        onChange={(e) =>
                                            setProductSearchQuery(
                                                e.target.value,
                                            )
                                        }
                                        disabled={
                                            !createOrderForm.data.buyer_id
                                        }
                                    />

                                    {filteredSearchProducts.length > 0 && (
                                        <div className="absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden rounded-md border bg-popover shadow-md">
                                            {filteredSearchProducts.map((p) => {
                                                const buyer = buyers.find(
                                                    (b: any) =>
                                                        b.id ===
                                                        createOrderForm.data
                                                            .buyer_id,
                                                );
                                                const price =
                                                    getProductTierPrice(
                                                        p,
                                                        buyer
                                                            ? buyer.tier_id
                                                            : null,
                                                    );

                                                return (
                                                    <button
                                                        key={p.id}
                                                        type="button"
                                                        className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-accent"
                                                        onClick={() => {
                                                            const existing =
                                                                createOrderForm.data.items.find(
                                                                    (i) =>
                                                                        i.product_id ===
                                                                        p.id,
                                                                );

                                                            if (existing) {
                                                                createOrderForm.setData(
                                                                    'items',
                                                                    createOrderForm.data.items.map(
                                                                        (i) =>
                                                                            i.product_id ===
                                                                            p.id
                                                                                ? {
                                                                                      ...i,
                                                                                      quantity:
                                                                                          i.quantity +
                                                                                          1,
                                                                                  }
                                                                                : i,
                                                                    ),
                                                                );
                                                            } else {
                                                                createOrderForm.setData(
                                                                    'items',
                                                                    [
                                                                        ...createOrderForm
                                                                            .data
                                                                            .items,
                                                                        {
                                                                            product_id:
                                                                                p.id,
                                                                            quantity: 1,
                                                                            name: p.name,
                                                                            sku: p.sku,
                                                                            price: price,
                                                                        },
                                                                    ],
                                                                );
                                                            }

                                                            setProductSearchQuery(
                                                                '',
                                                            );
                                                        }}
                                                    >
                                                        <span className="min-w-0">
                                                            <span className="block truncate font-medium">
                                                                {p.name}
                                                            </span>
                                                            <span className="block truncate text-xs text-muted-foreground">
                                                                {p.sku} ·{' '}
                                                                {formatCurrency(
                                                                    price,
                                                                )}
                                                            </span>
                                                        </span>
                                                        <Plus className="size-4 shrink-0 text-muted-foreground" />
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </CardContent>

                            <CardContent className="px-0">
                                {createOrderForm.data.items.length === 0 ? (
                                    <Empty className="border-t">
                                        <EmptyHeader>
                                            <EmptyMedia variant="icon">
                                                <ShoppingCart />
                                            </EmptyMedia>
                                            <EmptyTitle>
                                                Belum ada item
                                            </EmptyTitle>
                                            <EmptyDescription>
                                                Cari produk di kolom pencarian
                                                untuk menambahkan item pesanan.
                                            </EmptyDescription>
                                        </EmptyHeader>
                                    </Empty>
                                ) : (
                                    <div className="overflow-x-auto border-t">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>
                                                        Produk
                                                    </TableHead>
                                                    <TableHead className="w-40">
                                                        Harga satuan
                                                    </TableHead>
                                                    <TableHead className="w-36">
                                                        Qty
                                                    </TableHead>
                                                    <TableHead className="text-right">
                                                        Subtotal
                                                    </TableHead>
                                                    <TableHead className="w-12">
                                                        <span className="sr-only">
                                                            Hapus
                                                        </span>
                                                    </TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {createOrderForm.data.items.map(
                                                    (item, idx) => (
                                                        <TableRow
                                                            key={
                                                                item.product_id
                                                            }
                                                        >
                                                            <TableCell>
                                                                <div className="font-medium">
                                                                    {item.name}
                                                                </div>
                                                                <div className="text-xs text-muted-foreground">
                                                                    {item.sku}
                                                                </div>
                                                            </TableCell>
                                                            <TableCell>
                                                                <Input
                                                                    type="number"
                                                                    min={0}
                                                                    aria-label={`Harga satuan ${item.name}`}
                                                                    className="h-8 tabular-nums"
                                                                    value={
                                                                        item.price ??
                                                                        0
                                                                    }
                                                                    onChange={(
                                                                        e,
                                                                    ) => {
                                                                        const val =
                                                                            parseFloat(
                                                                                e
                                                                                    .target
                                                                                    .value,
                                                                            ) ||
                                                                            0;
                                                                        createOrderForm.setData(
                                                                            'items',
                                                                            createOrderForm.data.items.map(
                                                                                (
                                                                                    it,
                                                                                    i,
                                                                                ) =>
                                                                                    i ===
                                                                                    idx
                                                                                        ? {
                                                                                              ...it,
                                                                                              price: val,
                                                                                          }
                                                                                        : it,
                                                                            ),
                                                                        );
                                                                    }}
                                                                />
                                                            </TableCell>
                                                            <TableCell>
                                                                <div className="flex items-center gap-1">
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        size="icon"
                                                                        className="size-8 shrink-0"
                                                                        aria-label={`Kurangi ${item.name}`}
                                                                        onClick={() =>
                                                                            createOrderForm.setData(
                                                                                'items',
                                                                                createOrderForm.data.items.map(
                                                                                    (
                                                                                        it,
                                                                                        i,
                                                                                    ) =>
                                                                                        i ===
                                                                                        idx
                                                                                            ? {
                                                                                                  ...it,
                                                                                                  quantity:
                                                                                                      Math.max(
                                                                                                          1,
                                                                                                          it.quantity -
                                                                                                              1,
                                                                                                      ),
                                                                                              }
                                                                                            : it,
                                                                                ),
                                                                            )
                                                                        }
                                                                    >
                                                                        <Minus />
                                                                    </Button>
                                                                    <Input
                                                                        type="number"
                                                                        min={1}
                                                                        aria-label={`Jumlah ${item.name}`}
                                                                        className="h-8 w-14 px-1 text-center tabular-nums"
                                                                        value={
                                                                            item.quantity
                                                                        }
                                                                        onChange={(
                                                                            e,
                                                                        ) => {
                                                                            const val =
                                                                                parseInt(
                                                                                    e
                                                                                        .target
                                                                                        .value,
                                                                                ) ||
                                                                                1;
                                                                            createOrderForm.setData(
                                                                                'items',
                                                                                createOrderForm.data.items.map(
                                                                                    (
                                                                                        it,
                                                                                        i,
                                                                                    ) =>
                                                                                        i ===
                                                                                        idx
                                                                                            ? {
                                                                                                  ...it,
                                                                                                  quantity:
                                                                                                      Math.max(
                                                                                                          1,
                                                                                                          val,
                                                                                                      ),
                                                                                              }
                                                                                            : it,
                                                                                ),
                                                                            );
                                                                        }}
                                                                    />
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        size="icon"
                                                                        className="size-8 shrink-0"
                                                                        aria-label={`Tambah ${item.name}`}
                                                                        onClick={() =>
                                                                            createOrderForm.setData(
                                                                                'items',
                                                                                createOrderForm.data.items.map(
                                                                                    (
                                                                                        it,
                                                                                        i,
                                                                                    ) =>
                                                                                        i ===
                                                                                        idx
                                                                                            ? {
                                                                                                  ...it,
                                                                                                  quantity:
                                                                                                      it.quantity +
                                                                                                      1,
                                                                                              }
                                                                                            : it,
                                                                                ),
                                                                            )
                                                                        }
                                                                    >
                                                                        <Plus />
                                                                    </Button>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className="text-right font-medium tabular-nums">
                                                                {formatCurrency(
                                                                    (item.price ||
                                                                        0) *
                                                                        item.quantity,
                                                                )}
                                                            </TableCell>
                                                            <TableCell>
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="size-8 text-muted-foreground hover:text-destructive"
                                                                    aria-label={`Hapus ${item.name}`}
                                                                    onClick={() =>
                                                                        createOrderForm.setData(
                                                                            'items',
                                                                            createOrderForm.data.items.filter(
                                                                                (
                                                                                    _,
                                                                                    i,
                                                                                ) =>
                                                                                    i !==
                                                                                    idx,
                                                                            ),
                                                                        )
                                                                    }
                                                                >
                                                                    <Trash2 />
                                                                </Button>
                                                            </TableCell>
                                                        </TableRow>
                                                    ),
                                                )}
                                            </TableBody>
                                            <TableFooter>
                                                <TableRow>
                                                    <TableCell colSpan={3}>
                                                        Total estimasi
                                                    </TableCell>
                                                    <TableCell className="text-right font-medium tabular-nums">
                                                        {formatCurrency(
                                                            previewTotal,
                                                        )}
                                                    </TableCell>
                                                    <TableCell />
                                                </TableRow>
                                            </TableFooter>
                                        </Table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    <DialogFooter className="flex-row items-center justify-between border-t p-6">
                        <p className="hidden text-sm text-muted-foreground sm:block">
                            {createOrderForm.data.items.length} item · Total{' '}
                            <span className="font-medium tabular-nums text-foreground">
                                {formatCurrency(previewTotal)}
                            </span>
                        </p>
                        <div className="flex gap-2">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setIsCreateModalOpen(false);
                                    createOrderForm.reset();
                                    setProductSearchQuery('');
                                }}
                            >
                                Batal
                            </Button>
                            <Button
                                onClick={() => {
                                    createOrderForm.post('/orders', {
                                        onSuccess: () => {
                                            setIsCreateModalOpen(false);
                                            createOrderForm.reset();
                                            setProductSearchQuery('');
                                        },
                                    });
                                }}
                                disabled={
                                    createOrderForm.processing ||
                                    createOrderForm.data.items.length === 0 ||
                                    !createOrderForm.data.buyer_id
                                }
                            >
                                {createOrderForm.processing ? (
                                    <Loader2 className="animate-spin" />
                                ) : (
                                    <CheckCircle />
                                )}
                                Simpan pesanan
                            </Button>
                        </div>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Order type management */}
            <Dialog
                open={isTypesModalOpen}
                onOpenChange={(open) => {
                    setIsTypesModalOpen(open);

                    if (!open) {
                        setEditingType(null);
                        typeForm.reset();
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Pengaturan jenis pesanan</DialogTitle>
                        <DialogDescription>
                            Kelola daftar pilihan jenis pesanan yang tersedia
                            saat membuat pesanan.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        className="grid gap-2"
                        onSubmit={(e) => {
                            e.preventDefault();

                            if (editingType) {
                                typeForm.patch(
                                    `/order-types/${editingType.id}`,
                                    {
                                        onSuccess: () => {
                                            setEditingType(null);
                                            typeForm.reset();
                                        },
                                    },
                                );
                            } else {
                                typeForm.post('/order-types', {
                                    onSuccess: () => typeForm.reset(),
                                });
                            }
                        }}
                    >
                        <Label htmlFor="type-name">
                            {editingType
                                ? 'Ubah jenis pesanan'
                                : 'Tambah jenis baru'}
                        </Label>
                        <div className="flex gap-2">
                            <Input
                                id="type-name"
                                placeholder="Contoh: awal bulan"
                                value={typeForm.data.name}
                                onChange={(e) =>
                                    typeForm.setData('name', e.target.value)
                                }
                            />
                            <Button
                                type="submit"
                                size="icon"
                                className="shrink-0"
                                aria-label={
                                    editingType ? 'Simpan jenis' : 'Tambah jenis'
                                }
                                disabled={
                                    typeForm.processing || !typeForm.data.name
                                }
                            >
                                {typeForm.processing ? (
                                    <Loader2 className="animate-spin" />
                                ) : editingType ? (
                                    <Check />
                                ) : (
                                    <Plus />
                                )}
                            </Button>
                            {editingType && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="shrink-0"
                                    aria-label="Batalkan perubahan"
                                    onClick={() => {
                                        setEditingType(null);
                                        typeForm.reset();
                                    }}
                                >
                                    <X />
                                </Button>
                            )}
                        </div>
                    </form>

                    {(orderTypes as any[]).length === 0 ? (
                        <Empty className="rounded-md border">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <Tag />
                                </EmptyMedia>
                                <EmptyTitle>Belum ada jenis</EmptyTitle>
                                <EmptyDescription>
                                    Tambahkan jenis pesanan pertama melalui
                                    kolom di atas.
                                </EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    ) : (
                        <div className="max-h-64 divide-y overflow-y-auto rounded-md border">
                            {(orderTypes as any[]).map((type) => (
                                <div
                                    key={type.id}
                                    className="flex items-center justify-between gap-2 py-1.5 pr-1.5 pl-3"
                                >
                                    <span className="truncate text-sm capitalize">
                                        {type.name}
                                    </span>
                                    <div className="flex shrink-0 items-center">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="size-8 text-muted-foreground"
                                            aria-label={`Ubah ${type.name}`}
                                            onClick={() => {
                                                setEditingType(type);
                                                typeForm.setData(
                                                    'name',
                                                    type.name,
                                                );
                                            }}
                                        >
                                            <Pencil />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="size-8 text-muted-foreground hover:text-destructive"
                                            aria-label={`Hapus ${type.name}`}
                                            onClick={() =>
                                                setConfirmAction({
                                                    title: 'Hapus jenis pesanan?',
                                                    description: `Jenis pesanan "${type.name}" akan dihapus permanen.`,
                                                    confirmLabel: 'Hapus',
                                                    run: () =>
                                                        router.delete(
                                                            `/order-types/${type.id}`,
                                                        ),
                                                })
                                            }
                                        >
                                            <Trash2 />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline">Tutup</Button>
                        </DialogClose>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

OrderIndex.layout = {
    breadcrumbs: [
        {
            title: 'Manajemen Pesanan',
            href: ordersIndex.url(),
        },
    ],
};
