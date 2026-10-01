import { router } from '@inertiajs/react';
import {
    AlertCircle, Check, CheckCircle, Clock, CreditCard, Edit, Loader2,
    Minus, Package, Plus, Printer, Save, Search, Trash2, XCircle
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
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
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Table,
    TableBody,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { show as ordersShow, approve as ordersApprove, cancel as ordersCancel, update as ordersUpdate, invoice as ordersInvoice, restore as ordersRestore, restoreCancelled as ordersRestoreCancelled } from '@/routes/orders/index';

interface OrderItem {
    id: string;
    product_id: string;
    quantity: number;
    price: number;
    subtotal: number;
    product: {
        id?: string;
        name: string;
        sku: string;
    };
}

interface Order {
    id: string;
    order_number: string;
    status: string;
    total_amount: number;
    rejection_reason?: string;
    nama_pemesan: string;
    jenis_pesanan: string;
    created_at: string;
    buyer: {
        id: string;
        username: string;
        branch_name: string;
        phone: string;
    };
    tier: {
        id: string;
        name: string;
    };
    items: OrderItem[];
    history_logs?: {
        id: string;
        message: string;
        created_at: string;
        user: {
            username: string;
        };
    }[];
    permissions: {
        can_edit: boolean;
        can_cancel: boolean;
        can_approve: boolean;
        can_reject: boolean;
        can_generate_invoice: boolean;
    };
    is_trashed?: boolean;
}

interface AvailableProduct {
    id: string;
    name: string;
    sku: string;
    base_price: number;
}

const FALLBACK_ORDER_TYPES = [
    'awal bulan',
    'akhir bulan',
    'pertengahan bulan',
    'Lembur',
    'tambahan bulan ini',
    'opening',
    'teknisi',
];

function StatusBadge({ status }: { status: string }) {
    switch (status?.toLowerCase()) {
        case 'approved':
            return (
                <Badge className="border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle className="size-3" /> Disetujui
                </Badge>
            );
        case 'pending':
            return (
                <Badge className="border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <Clock className="size-3" /> Menunggu
                </Badge>
            );
        case 'rejected':
            return (
                <Badge className="border-destructive/20 bg-destructive/10 text-destructive">
                    <AlertCircle className="size-3" /> Ditolak
                </Badge>
            );
        case 'cancelled':
            return (
                <Badge variant="secondary">
                    <XCircle className="size-3" /> Dibatalkan
                </Badge>
            );
        case 'paid':
            return (
                <Badge className="border-blue-500/20 bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <CreditCard className="size-3" /> Sudah Bayar
                </Badge>
            );
        case 'verified':
            return (
                <Badge className="border-indigo-500/20 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    <Check className="size-3" /> Lunas
                </Badge>
            );
        default:
            return <Badge variant="outline">{status}</Badge>;
    }
}

export function OrderDetailSheet({ open, onOpenChange, orderId, onReject, onApprove, availableTypes = [] }: {
    open: boolean,
    onOpenChange: (val: boolean) => void,
    orderId: string | null,
    onReject?: (order: any) => void,
    onApprove?: (order: any) => void,
    availableTypes?: string[]
}) {
    const [order, setOrder] = useState<Order | null>(null);
    const [loading, setLoading] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editedItems, setEditedItems] = useState<OrderItem[]>([]);
    const [availableProducts, setAvailableProducts] = useState<AvailableProduct[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [editedNamaPemesan, setEditedNamaPemesan] = useState('');
    const [editedJenisPesanan, setEditedJenisPesanan] = useState('');
    const [editedDate, setEditedDate] = useState('');
    const [confirmAction, setConfirmAction] = useState<{
        title: string;
        description: string;
        confirmLabel: string;
        run: () => void;
    } | null>(null);

    useEffect(() => {
        if (open && orderId) {
            // Use a slight delay to avoid synchronous state updates in effect
            const timer = setTimeout(() => {
                setOrder(null);
                setIsEditing(false);
                setLoading(true);
            }, 0);

            fetch(ordersShow.url(orderId))
                .then(res => res.json())
                .then(data => {
                    const fetchedOrder = data.data ?? data;
                    setOrder(fetchedOrder);
                    setEditedItems(fetchedOrder.items || []);
                    setEditedNamaPemesan(fetchedOrder.nama_pemesan || '');
                    setEditedJenisPesanan(fetchedOrder.jenis_pesanan || '');

                    // Format date to YYYY-MM-DD for input type="date"
                    if (fetchedOrder.created_at) {
                        const dateObj = new Date(fetchedOrder.created_at);
                        setEditedDate(dateObj.toISOString().split('T')[0]);
                    }

                    setLoading(false);
                })
                .catch(() => setLoading(false));

            return () => clearTimeout(timer);
        }
    }, [open, orderId]);

    const fetchAvailableProducts = async () => {
        if (availableProducts.length > 0) {
            return;
        }

        try {
            const res = await fetch('/api/products');
            const data = await res.json();
            setAvailableProducts(data);
        } catch (err) {
            console.error('Failed to fetch products', err);
        }
    };

    const toggleEdit = () => {
        if (!isEditing && order) {
            fetchAvailableProducts();
            setEditedItems(order.items || []);
            setEditedNamaPemesan(order.nama_pemesan || '');
            setEditedJenisPesanan(order.jenis_pesanan || '');
            const dateObj = new Date(order.created_at);
            setEditedDate(dateObj.toISOString().split('T')[0]);
        }

        setIsEditing(!isEditing);
    };

    const handleQuantityChange = (productId: string, newQty: number) => {
        setEditedItems(prev => prev.map(item =>
            item.product_id === productId ? { ...item, quantity: Math.max(1, newQty), subtotal: item.price * Math.max(1, newQty) } : item
        ));
    };

    const handleRemoveItem = (productId: string) => {
        setEditedItems(prev => prev.filter(item => item.product_id !== productId));
    };

    const handleAddItem = (product: AvailableProduct) => {
        if (editedItems.find(item => item.product_id === product.id)) {
            return;
        }

        const newItem: OrderItem = {
            id: `new-${crypto.randomUUID()}`,
            product_id: product.id,
            quantity: 1,
            price: product.base_price,
            subtotal: product.base_price,
            product: {
                name: product.name,
                sku: product.sku
            }
        };

        setEditedItems(prev => [...prev, newItem]);
        setSearchQuery('');
    };

    const filteredProducts = useMemo(() => {
        if (!searchQuery) {
            return [];
        }

        return availableProducts
            .filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.sku.toLowerCase().includes(searchQuery.toLowerCase()))
            .filter(p => !editedItems.find(item => item.product_id === p.id))
            .slice(0, 5);
    }, [searchQuery, availableProducts, editedItems]);

    const previewTotal = useMemo(() => {
        return editedItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
    }, [editedItems]);

    const handleSaveRevision = () => {
        if (!order || isSaving) {
            return;
        }

        setIsSaving(true);

        router.patch(ordersUpdate.url(order.id), {
            nama_pemesan: editedNamaPemesan,
            jenis_pesanan: editedJenisPesanan,
            created_at: editedDate,
            items: editedItems.map(item => ({
                product_id: item.product_id,
                quantity: item.quantity
            }))
        }, {
            onSuccess: () => {
                setIsSaving(false);
                setIsEditing(false);
                onOpenChange(false);
            },
            onError: () => setIsSaving(false)
        });
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);
    };

    const handleApprove = () => {
        if (!order) {
            return;
        }

        // Delegate to the parent so approval goes through the shared confirmation
        // dialog, which surfaces any stock that would go negative.
        if (onApprove) {
            onOpenChange(false);
            onApprove(order);

            return;
        }

        router.post(ordersApprove.url(order.id), {}, {
            onSuccess: () => onOpenChange(false),
        });
    };

    const handleCancel = () => {
        if (!order) {
            return;
        }

        setConfirmAction({
            title: 'Batalkan pesanan ini?',
            description: `Pesanan ${order.order_number} akan dibatalkan. Tindakan ini tidak dapat diurungkan.`,
            confirmLabel: 'Batalkan pesanan',
            run: () =>
                router.patch(ordersCancel.url(order.id), {}, {
                    onSuccess: () => onOpenChange(false),
                }),
        });
    };

    const handlePrintInvoice = () => {
        if (!order) {
            return;
        }

        // Mark as printed in background
        fetch(`/orders/${order.id}/mark-as-printed`, {
            method: 'POST',
            headers: {
                'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            }
        }).then(() => {
            // Update local state if needed or just refresh via Inertia
            router.reload({ only: ['orders'] });
        });

        window.open(ordersInvoice.url(order.id), '_blank');
    };

    const handleRestore = () => {
        if (!order) {
            return;
        }

        setConfirmAction({
            title: 'Pulihkan pesanan?',
            description: `Pesanan ${order.order_number} akan dikembalikan dari tempat sampah.`,
            confirmLabel: 'Pulihkan',
            run: () =>
                router.post(ordersRestore.url(order.id), {}, {
                    onSuccess: () => onOpenChange(false),
                }),
        });
    };

    const handleRestoreCancelled = () => {
        if (!order) {
            return;
        }

        setConfirmAction({
            title: 'Aktifkan kembali pesanan?',
            description: `Status pesanan ${order.order_number} akan kembali menjadi PENDING.`,
            confirmLabel: 'Aktifkan',
            run: () =>
                router.post(ordersRestoreCancelled.url(order.id), {}, {
                    onSuccess: () => onOpenChange(false),
                }),
        });
    };

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent
                side="right"
                className="flex h-full w-full flex-col gap-0 p-0 sm:max-w-2xl lg:max-w-4xl"
            >
                {loading ? (
                    <>
                        <SheetHeader className="border-b p-6">
                            <SheetTitle>Detail pesanan</SheetTitle>
                            <SheetDescription>Memuat data pesanan…</SheetDescription>
                        </SheetHeader>
                        <div className="flex-1 space-y-4 overflow-y-auto p-6">
                            <Skeleton className="h-24 w-full rounded-xl" />
                            <div className="grid gap-4 md:grid-cols-2">
                                <Skeleton className="h-48 rounded-xl" />
                                <Skeleton className="h-48 rounded-xl" />
                            </div>
                            <Skeleton className="h-64 w-full rounded-xl" />
                        </div>
                    </>
                ) : order ? (
                    <>
                        <SheetHeader className="border-b p-6">
                            <div className="flex flex-wrap items-center gap-2">
                                <SheetTitle className="font-mono text-base">
                                    {order.order_number}
                                </SheetTitle>
                                <StatusBadge status={order.status} />
                                {isEditing && (
                                    <Badge variant="outline">Mode revisi</Badge>
                                )}
                            </div>
                            <SheetDescription>
                                {order.jenis_pesanan === 'opening'
                                    ? 'Laporan pembukaan'
                                    : 'Rincian pesanan'}{' '}
                                ·{' '}
                                {new Date(order.created_at).toLocaleDateString(
                                    'id-ID',
                                    {
                                        day: 'numeric',
                                        month: 'long',
                                        year: 'numeric',
                                    },
                                )}
                            </SheetDescription>
                        </SheetHeader>

                        <div className="flex-1 space-y-4 overflow-y-auto p-6">
                            <Card>
                                <CardHeader>
                                    <CardDescription>
                                        {isEditing
                                            ? 'Revisi tagihan'
                                            : 'Total tagihan'}
                                    </CardDescription>
                                    <CardTitle
                                        className={`text-3xl tabular-nums ${isEditing ? 'text-amber-600 dark:text-amber-400' : ''}`}
                                    >
                                        {formatCurrency(
                                            isEditing
                                                ? previewTotal
                                                : order.total_amount,
                                        )}
                                    </CardTitle>
                                </CardHeader>
                            </Card>

                            <div className="grid gap-4 md:grid-cols-2">
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="text-base">
                                            Profil pembeli
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4 text-sm">
                                        <div className="grid gap-1">
                                            <span className="text-xs text-muted-foreground">
                                                Username
                                            </span>
                                            <span className="font-medium">
                                                {order.buyer.username}
                                            </span>
                                        </div>

                                        <Separator />

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="grid gap-1">
                                                <span className="text-xs text-muted-foreground">
                                                    Cabang
                                                </span>
                                                <span className="font-medium">
                                                    {order.buyer.branch_name ||
                                                        '—'}
                                                </span>
                                            </div>
                                            <div className="grid gap-1">
                                                <span className="text-xs text-muted-foreground">
                                                    WhatsApp
                                                </span>
                                                {order.buyer.phone ? (
                                                    <a
                                                        href={`https://wa.me/${order.buyer.phone.replace(/\D/g, '').replace(/^0/, '62')}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="font-medium text-primary underline-offset-4 hover:underline"
                                                    >
                                                        {order.buyer.phone}
                                                    </a>
                                                ) : (
                                                    <span className="font-medium">
                                                        —
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <Separator />

                                        <div className="grid gap-2">
                                            <Label htmlFor="detail-nama-pemesan">
                                                Nama pemesan
                                            </Label>
                                            {isEditing ? (
                                                <Input
                                                    id="detail-nama-pemesan"
                                                    value={editedNamaPemesan}
                                                    onChange={(e) =>
                                                        setEditedNamaPemesan(
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                            ) : (
                                                <span className="font-medium">
                                                    {order.nama_pemesan || '—'}
                                                </span>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardHeader>
                                        <CardTitle className="text-base">
                                            Distribusi
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4 text-sm">
                                        <div className="grid gap-1">
                                            <span className="text-xs text-muted-foreground">
                                                Tier harga
                                            </span>
                                            <div>
                                                <Badge variant="secondary">
                                                    {order.tier.name}
                                                </Badge>
                                            </div>
                                        </div>

                                        <Separator />

                                        <div className="grid gap-2">
                                            <Label htmlFor="detail-jenis">
                                                Jenis pesanan
                                            </Label>
                                            {isEditing ? (
                                                <>
                                                    <Select
                                                        value={
                                                            editedJenisPesanan
                                                        }
                                                        onValueChange={
                                                            setEditedJenisPesanan
                                                        }
                                                    >
                                                        <SelectTrigger
                                                            id="detail-jenis"
                                                            className="w-full"
                                                        >
                                                            <SelectValue placeholder="Pilih jenis" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {(availableTypes.length >
                                                            0
                                                                ? availableTypes
                                                                : FALLBACK_ORDER_TYPES
                                                            ).map((type) => (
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
                                                    <Label
                                                        htmlFor="detail-tanggal"
                                                        className="mt-2"
                                                    >
                                                        Tanggal pesanan
                                                    </Label>
                                                    <Input
                                                        id="detail-tanggal"
                                                        type="date"
                                                        value={editedDate}
                                                        onChange={(e) =>
                                                            setEditedDate(
                                                                e.target.value,
                                                            )
                                                        }
                                                    />
                                                </>
                                            ) : (
                                                <div className="flex flex-wrap gap-2">
                                                    <Badge
                                                        variant="outline"
                                                        className="capitalize"
                                                    >
                                                        {order.jenis_pesanan}
                                                    </Badge>
                                                    <Badge variant="outline">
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
                                                    </Badge>
                                                </div>
                                            )}
                                        </div>

                                        {order.rejection_reason &&
                                            !isEditing && (
                                                <>
                                                    <Separator />
                                                    <Alert variant="destructive">
                                                        <XCircle />
                                                        <AlertTitle>
                                                            Catatan penolakan
                                                        </AlertTitle>
                                                        <AlertDescription>
                                                            {
                                                                order.rejection_reason
                                                            }
                                                        </AlertDescription>
                                                    </Alert>
                                                </>
                                            )}
                                    </CardContent>
                                </Card>
                            </div>

                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">
                                        Item pesanan
                                    </CardTitle>
                                    {isEditing && (
                                        <div className="relative pt-2">
                                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 text-muted-foreground" />
                                            <Input
                                                placeholder="Cari produk untuk ditambahkan…"
                                                className="pl-9"
                                                value={searchQuery}
                                                onChange={(e) =>
                                                    setSearchQuery(
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                            {filteredProducts.length > 0 && (
                                                <div className="absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded-md border bg-popover shadow-md">
                                                    {filteredProducts.map(
                                                        (p) => (
                                                            <button
                                                                key={p.id}
                                                                type="button"
                                                                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-accent"
                                                                onMouseDown={(
                                                                    e,
                                                                ) => {
                                                                    e.preventDefault();
                                                                    e.stopPropagation();
                                                                    handleAddItem(
                                                                        p,
                                                                    );
                                                                }}
                                                            >
                                                                <span>
                                                                    <span className="font-medium">
                                                                        {p.name}
                                                                    </span>
                                                                    <span className="block text-xs text-muted-foreground">
                                                                        SKU:{' '}
                                                                        {p.sku}
                                                                    </span>
                                                                </span>
                                                                <Plus className="size-4 shrink-0 text-muted-foreground" />
                                                            </button>
                                                        ),
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </CardHeader>
                                <CardContent className="px-0">
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead className="pl-6">
                                                        Produk
                                                    </TableHead>
                                                    <TableHead className="text-center">
                                                        Qty
                                                    </TableHead>
                                                    <TableHead className="text-right">
                                                        Satuan
                                                    </TableHead>
                                                    <TableHead className="text-right">
                                                        Subtotal
                                                    </TableHead>
                                                    {isEditing && (
                                                        <TableHead className="pr-6 text-right">
                                                            Hapus
                                                        </TableHead>
                                                    )}
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {(isEditing
                                                    ? editedItems
                                                    : order.items
                                                )?.map((item) => (
                                                    <TableRow key={item.id}>
                                                        <TableCell className="pl-6">
                                                            <div className="font-medium">
                                                                {
                                                                    item.product
                                                                        .name
                                                                }
                                                            </div>
                                                            <div className="font-mono text-xs text-muted-foreground">
                                                                {
                                                                    item.product
                                                                        .sku
                                                                }
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>
                                                            {isEditing ? (
                                                                <div className="flex items-center justify-center gap-1">
                                                                    <Button
                                                                        variant="outline"
                                                                        size="icon"
                                                                        className="size-8"
                                                                        aria-label="Kurangi"
                                                                        onClick={() =>
                                                                            handleQuantityChange(
                                                                                item.product_id,
                                                                                item.quantity -
                                                                                    1,
                                                                            )
                                                                        }
                                                                    >
                                                                        <Minus />
                                                                    </Button>
                                                                    <Input
                                                                        type="number"
                                                                        className="w-16 text-center"
                                                                        aria-label={`Jumlah ${item.product.name}`}
                                                                        value={
                                                                            item.quantity
                                                                        }
                                                                        onChange={(
                                                                            e,
                                                                        ) =>
                                                                            handleQuantityChange(
                                                                                item.product_id,
                                                                                parseInt(
                                                                                    e
                                                                                        .target
                                                                                        .value,
                                                                                ) ||
                                                                                    1,
                                                                            )
                                                                        }
                                                                    />
                                                                    <Button
                                                                        variant="outline"
                                                                        size="icon"
                                                                        className="size-8"
                                                                        aria-label="Tambah"
                                                                        onClick={() =>
                                                                            handleQuantityChange(
                                                                                item.product_id,
                                                                                item.quantity +
                                                                                    1,
                                                                            )
                                                                        }
                                                                    >
                                                                        <Plus />
                                                                    </Button>
                                                                </div>
                                                            ) : (
                                                                <div className="text-center tabular-nums">
                                                                    {
                                                                        item.quantity
                                                                    }
                                                                </div>
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="text-right tabular-nums text-muted-foreground">
                                                            {formatCurrency(
                                                                item.price,
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="text-right font-medium tabular-nums">
                                                            {formatCurrency(
                                                                item.price *
                                                                    item.quantity,
                                                            )}
                                                        </TableCell>
                                                        {isEditing && (
                                                            <TableCell className="pr-6 text-right">
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    aria-label={`Hapus ${item.product.name}`}
                                                                    onClick={(
                                                                        e,
                                                                    ) => {
                                                                        e.preventDefault();
                                                                        e.stopPropagation();
                                                                        handleRemoveItem(
                                                                            item.product_id,
                                                                        );
                                                                    }}
                                                                >
                                                                    <Trash2 className="text-destructive" />
                                                                </Button>
                                                            </TableCell>
                                                        )}
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                            <TableFooter>
                                                <TableRow>
                                                    <TableCell
                                                        colSpan={3}
                                                        className="pl-6"
                                                    >
                                                        Total
                                                    </TableCell>
                                                    <TableCell
                                                        className={`text-right text-base font-semibold tabular-nums ${isEditing ? 'text-amber-600 dark:text-amber-400' : ''}`}
                                                    >
                                                        {formatCurrency(
                                                            isEditing
                                                                ? previewTotal
                                                                : order.total_amount,
                                                        )}
                                                    </TableCell>
                                                    {isEditing && (
                                                        <TableCell />
                                                    )}
                                                </TableRow>
                                            </TableFooter>
                                        </Table>
                                    </div>
                                </CardContent>
                            </Card>

                            {order.history_logs &&
                                order.history_logs.length > 0 &&
                                !isEditing && (
                                    <Card>
                                        <CardHeader>
                                            <CardTitle className="text-base">
                                                Riwayat pesanan
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="space-y-3">
                                            {order.history_logs.map((log) => (
                                                <div
                                                    key={log.id}
                                                    className="flex gap-3 text-sm"
                                                >
                                                    <div className="mt-1.5 size-2 shrink-0 rounded-full bg-muted-foreground/40" />
                                                    <div className="min-w-0 flex-1">
                                                        <p>{log.message}</p>
                                                        <p className="text-xs text-muted-foreground">
                                                            {log.user.username} ·{' '}
                                                            {log.created_at}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))}
                                        </CardContent>
                                    </Card>
                                )}
                        </div>

                        <SheetFooter className="flex-row flex-wrap items-center gap-2 border-t p-6">
                            {isEditing ? (
                                <>
                                    <Button
                                        onClick={handleSaveRevision}
                                        disabled={
                                            isSaving || editedItems.length === 0
                                        }
                                    >
                                        {isSaving ? (
                                            <Loader2 className="animate-spin" />
                                        ) : (
                                            <Save />
                                        )}
                                        Simpan revisi
                                    </Button>
                                    <Button
                                        variant="outline"
                                        onClick={() => setIsEditing(false)}
                                    >
                                        Batal
                                    </Button>
                                </>
                            ) : (
                                <>
                                    {order.permissions.can_approve && (
                                        <Button onClick={handleApprove}>
                                            <CheckCircle /> Setujui
                                        </Button>
                                    )}
                                    {order.permissions.can_edit && (
                                        <Button
                                            variant="outline"
                                            onClick={toggleEdit}
                                        >
                                            <Edit /> Revisi
                                        </Button>
                                    )}
                                    {order.permissions.can_generate_invoice && (
                                        <Button
                                            variant="outline"
                                            onClick={handlePrintInvoice}
                                        >
                                            <Printer /> Cetak invoice
                                        </Button>
                                    )}
                                    {order.permissions.can_reject && (
                                        <Button
                                            variant="outline"
                                            onClick={() => onReject?.(order)}
                                        >
                                            <XCircle /> Tolak
                                        </Button>
                                    )}
                                    {order.permissions.can_cancel && (
                                        <Button
                                            variant="outline"
                                            onClick={handleCancel}
                                        >
                                            <XCircle /> Batalkan
                                        </Button>
                                    )}
                                    {order.is_trashed && (
                                        <Button onClick={handleRestore}>
                                            <CheckCircle /> Pulihkan
                                        </Button>
                                    )}
                                    {order.status === 'CANCELLED' &&
                                        !order.is_trashed && (
                                            <Button
                                                onClick={handleRestoreCancelled}
                                            >
                                                <CheckCircle /> Aktifkan kembali
                                            </Button>
                                        )}
                                    <Button
                                        variant="ghost"
                                        className="ml-auto"
                                        onClick={() => onOpenChange(false)}
                                    >
                                        Tutup
                                    </Button>
                                </>
                            )}
                        </SheetFooter>
                    </>
                ) : (
                    <>
                        <SheetHeader className="border-b p-6">
                            <SheetTitle>Detail pesanan</SheetTitle>
                            <SheetDescription>
                                Data pesanan tidak tersedia.
                            </SheetDescription>
                        </SheetHeader>
                        <Empty className="flex-1">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <Package />
                                </EmptyMedia>
                                <EmptyTitle>Pesanan tidak ditemukan</EmptyTitle>
                                <EmptyDescription>
                                    Pesanan mungkin sudah dihapus atau Anda
                                    tidak memiliki akses.
                                </EmptyDescription>
                            </EmptyHeader>
                            <EmptyContent>
                                <Button
                                    variant="outline"
                                    onClick={() => onOpenChange(false)}
                                >
                                    Tutup
                                </Button>
                            </EmptyContent>
                        </Empty>
                    </>
                )}
            </SheetContent>

            <AlertDialog
                open={confirmAction !== null}
                onOpenChange={(isOpen) => !isOpen && setConfirmAction(null)}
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
        </Sheet>
    );
}

