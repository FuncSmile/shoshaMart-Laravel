import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowRight,
    Check,
    CheckCircle,
    ChevronDown,
    Clock,
    CreditCard,
    LayoutDashboard,
    Package,
    RotateCcw,
    ShoppingBag,
    Trash2,
    TrendingUp,
    Users,
    X,
} from 'lucide-react';
import type { ComponentType, FormEvent } from 'react';
import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import ProfileController from '@/actions/App/Http/Controllers/ProfileController';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import type { ChartConfig } from '@/components/ui/chart';
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from '@/components/ui/chart';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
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
    DropdownMenuLabel,
    DropdownMenuSeparator,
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { dashboard } from '@/routes';
import { index as ordersIndex } from '@/routes/orders/index';
import { index as productsIndex } from '@/routes/products/index';
import { index as usersIndex } from '@/routes/users/index';
import type { User } from '@/types';

type Stat = {
    title: string;
    value: string | number;
    icon: string;
    color: string;
};

type RecentActivity = {
    id: string;
    order_number?: string;
    nama_pemesan?: string;
    jenis_pesanan?: string;
    status: string;
    total_amount: number;
    created_at: string;
    buyer?: {
        username: string;
        branch_name: string;
    };
};

type ChartPoint = {
    name: string;
    total: number;
};

type Filters = {
    branch_name: string;
    jenis_pesanan: string;
    status: string;
    tier_id: string;
    start_date: string;
    end_date: string;
};

type TierOption = {
    id: string;
    name: string;
};

type Props = {
    stats: Stat[];
    recentActivity: RecentActivity[];
    chartData?: ChartPoint[];
    filters: Filters;
    options: {
        branches: string[];
        types: string[];
        statuses: string[];
        tiers: TierOption[];
    };
};

type DashboardUser = User & {
    has_verified_phone?: boolean;
    tier?: { name?: string } | null;
};

const statIcons: Record<string, ComponentType<{ className?: string }>> = {
    users: Users,
    package: Package,
    'shopping-bag': ShoppingBag,
    'trending-up': TrendingUp,
    'layout-dashboard': LayoutDashboard,
    clock: Clock,
};

const chartConfig = {
    total: {
        label: 'Total Pembelian',
        color: 'var(--chart-1)',
    },
} satisfies ChartConfig;

const currency = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
});

const formatCurrency = (amount: number) => currency.format(amount);

const formatCompactRupiah = (value: number) => {
    if (value >= 1_000_000) {
        return `Rp ${(value / 1_000_000).toFixed(1)}jt`;
    }

    if (value >= 1_000) {
        return `Rp ${Math.round(value / 1_000)}rb`;
    }

    return `Rp ${value}`;
};

const formatDate = (value: string) =>
    new Date(value).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });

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
                    <X className="size-3" /> Dibatalkan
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
        case 'trashed':
            return (
                <Badge className="border-destructive/20 bg-destructive/10 text-destructive">
                    <Trash2 className="size-3" /> Terhapus
                </Badge>
            );
        default:
            return <Badge variant="outline">{status}</Badge>;
    }
}

export default function Dashboard({
    stats,
    recentActivity,
    chartData,
    filters,
    options,
}: Props) {
    const { auth, errors: pageErrors } = usePage().props;
    const user = auth?.user as DashboardUser | undefined;

    const {
        data: phoneData,
        setData: setPhoneData,
        post: postPhone,
        processing: isSavingPhone,
        errors: phoneErrors,
    } = useForm({
        phone: (user?.phone as string) ?? '',
        has_verified_phone: false,
    });

    const [isPhoneModalOpen, setIsPhoneModalOpen] = useState(
        user?.role === 'BUYER' && !user?.has_verified_phone,
    );

    if (!user) {
        return null;
    }

    const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN_TIER';
    const hasDateFilter = Boolean(filters?.start_date || filters?.end_date);
    const hasActiveFilter = Boolean(
        filters?.branch_name ||
            filters?.jenis_pesanan ||
            filters?.status ||
            filters?.tier_id ||
            hasDateFilter,
    );

    const submitPhone = (e: FormEvent) => {
        e.preventDefault();
        postPhone(ProfileController.updatePhone.url(), {
            onSuccess: () => setIsPhoneModalOpen(false),
        });
    };

    const applyFilter = (key: keyof Filters, value: string) => {
        router.get(
            dashboard.url(),
            { ...filters, [key]: value === 'all' ? '' : value },
            {
                preserveState: true,
                preserveScroll: true,
                only: ['stats', 'recentActivity', 'chartData', 'filters'],
            },
        );
    };

    const resetFilters = () => {
        router.get(
            dashboard.url(),
            {},
            { preserveState: true, preserveScroll: true },
        );
    };

    const chartPoints = chartData?.length ?? 0;
    const chartTickInterval = Math.max(0, Math.ceil(chartPoints / 8) - 1);
    const chartPeriodLabel = hasDateFilter
        ? `Total transaksi harian pada rentang tanggal yang dipilih (${chartPoints} hari).`
        : 'Total transaksi harian selama 30 hari terakhir.';

    const subtitle =
        user.role === 'SUPERADMIN'
            ? 'Ringkasan operasional Shosha Mart hari ini.'
            : user.role === 'ADMIN_TIER'
              ? `Ringkasan untuk tier ${user.tier?.name ?? 'Anda'}.`
              : `Cabang ${user.branch_name ?? 'Utama'}.`;

    return (
        <>
            <Head title="Dasbor" />

            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Selamat datang, {user.username}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {subtitle}
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        {user.role === 'BUYER' && (
                            <Button asChild>
                                <Link href={productsIndex.url()}>
                                    Belanja <ArrowRight />
                                </Link>
                            </Button>
                        )}

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline">
                                    Menu cepat <ChevronDown />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                                <DropdownMenuLabel>
                                    Buka halaman
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem asChild>
                                    <Link href={productsIndex.url()}>
                                        <Package /> Katalog produk
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                    <Link href={ordersIndex.url()}>
                                        <ShoppingBag /> Daftar pesanan
                                    </Link>
                                </DropdownMenuItem>
                                {isAdmin && (
                                    <DropdownMenuItem asChild>
                                        <Link href={usersIndex.url()}>
                                            <Users /> Manajemen pengguna
                                        </Link>
                                    </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>

                {isAdmin && (
                    <Card>
                        <CardContent className="flex flex-wrap items-end gap-x-4 gap-y-3">
                            <div className="grid min-w-40 flex-1 gap-2">
                                <Label htmlFor="filter-branch">Cabang</Label>
                                <Select
                                    value={filters.branch_name || 'all'}
                                    onValueChange={(v) =>
                                        applyFilter('branch_name', v)
                                    }
                                >
                                    <SelectTrigger
                                        id="filter-branch"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Semua cabang" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua cabang
                                        </SelectItem>
                                        {options.branches.map((b) => (
                                            <SelectItem key={b} value={b}>
                                                {b}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {options.tiers.length > 0 && (
                                <div className="grid min-w-32 flex-1 gap-2">
                                    <Label htmlFor="filter-tier">Tier</Label>
                                    <Select
                                        value={filters.tier_id || 'all'}
                                        onValueChange={(v) =>
                                            applyFilter('tier_id', v)
                                        }
                                    >
                                        <SelectTrigger
                                            id="filter-tier"
                                            className="w-full"
                                        >
                                            <SelectValue placeholder="Semua tier" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua tier
                                            </SelectItem>
                                            {options.tiers.map((t) => (
                                                <SelectItem
                                                    key={t.id}
                                                    value={t.id}
                                                >
                                                    {t.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                            <div className="grid min-w-40 flex-1 gap-2">
                                <Label htmlFor="filter-type">Jenis</Label>
                                <Select
                                    value={filters.jenis_pesanan || 'all'}
                                    onValueChange={(v) =>
                                        applyFilter('jenis_pesanan', v)
                                    }
                                >
                                    <SelectTrigger
                                        id="filter-type"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Semua jenis" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua jenis
                                        </SelectItem>
                                        {options.types.map((t) => (
                                            <SelectItem key={t} value={t}>
                                                {t}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="grid min-w-36 flex-1 gap-2">
                                <Label htmlFor="filter-status">Status</Label>
                                <Select
                                    value={filters.status || 'all'}
                                    onValueChange={(v) =>
                                        applyFilter('status', v)
                                    }
                                >
                                    <SelectTrigger
                                        id="filter-status"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Semua status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua status
                                        </SelectItem>
                                        {options.statuses.map((s) => (
                                            <SelectItem key={s} value={s}>
                                                {s}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="grid shrink-0 gap-2">
                                <Label htmlFor="filter-start">
                                    Rentang tanggal
                                </Label>
                                <div className="flex items-center gap-2">
                                    <Input
                                        id="filter-start"
                                        type="date"
                                        className="w-36"
                                        value={filters.start_date ?? ''}
                                        max={filters.end_date || undefined}
                                        onChange={(e) =>
                                            applyFilter(
                                                'start_date',
                                                e.target.value,
                                            )
                                        }
                                        aria-invalid={Boolean(
                                            pageErrors?.start_date,
                                        )}
                                    />
                                    <span className="text-sm text-muted-foreground">
                                        —
                                    </span>
                                    <Input
                                        id="filter-end"
                                        type="date"
                                        className="w-36"
                                        aria-label="Sampai tanggal"
                                        value={filters.end_date ?? ''}
                                        min={filters.start_date || undefined}
                                        onChange={(e) =>
                                            applyFilter(
                                                'end_date',
                                                e.target.value,
                                            )
                                        }
                                        aria-invalid={Boolean(
                                            pageErrors?.end_date,
                                        )}
                                    />
                                </div>
                                {(pageErrors?.start_date ||
                                    pageErrors?.end_date) && (
                                    <p className="text-sm text-destructive">
                                        {pageErrors.start_date ??
                                            pageErrors.end_date}
                                    </p>
                                )}
                            </div>

                            <Button
                                variant="ghost"
                                className="ml-auto shrink-0"
                                onClick={resetFilters}
                                disabled={!hasActiveFilter}
                            >
                                <RotateCcw /> Reset
                            </Button>
                        </CardContent>
                    </Card>
                )}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {stats?.map((stat) => {
                        const Icon = statIcons[stat.icon] ?? Package;

                        return (
                            <Card key={stat.title}>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0">
                                    <CardTitle className="text-sm font-medium text-muted-foreground">
                                        {stat.title}
                                    </CardTitle>
                                    <Icon className={`size-4 ${stat.color}`} />
                                </CardHeader>
                                <CardContent>
                                    <div className="text-3xl font-semibold tracking-tight">
                                        {stat.value}
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>

                {isAdmin && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Tren pembelian
                            </CardTitle>
                            <CardDescription>
                                {chartPeriodLabel}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <ChartContainer
                                config={chartConfig}
                                className="h-[280px] w-full"
                            >
                                <AreaChart
                                    data={chartData ?? []}
                                    margin={{ left: 4, right: 24, top: 12 }}
                                >
                                    <CartesianGrid vertical={false} />
                                    <XAxis
                                        dataKey="name"
                                        tickLine={false}
                                        axisLine={false}
                                        tickMargin={8}
                                        interval={chartTickInterval}
                                        minTickGap={16}
                                    />
                                    <YAxis
                                        tickLine={false}
                                        axisLine={false}
                                        tickMargin={8}
                                        width={72}
                                        tickFormatter={formatCompactRupiah}
                                    />
                                    <ChartTooltip
                                        content={
                                            <ChartTooltipContent
                                                formatter={(value) => (
                                                    <span className="font-mono">
                                                        {formatCurrency(
                                                            Number(value),
                                                        )}
                                                    </span>
                                                )}
                                            />
                                        }
                                    />
                                    <Area
                                        dataKey="total"
                                        type="monotone"
                                        stroke="var(--color-total)"
                                        strokeWidth={2}
                                        fill="var(--color-total)"
                                        fillOpacity={0.15}
                                    />
                                </AreaChart>
                            </ChartContainer>
                        </CardContent>
                    </Card>
                )}

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0">
                        <div className="space-y-1.5">
                            <CardTitle className="text-base">
                                {isAdmin ? 'Pesanan terbaru' : 'Riwayat pesanan'}
                            </CardTitle>
                            <CardDescription>
                                5 transaksi terakhir sesuai filter aktif.
                            </CardDescription>
                        </div>
                        <Button variant="ghost" size="sm" asChild>
                            <Link href={ordersIndex.url()}>
                                Lihat semua <ArrowRight />
                            </Link>
                        </Button>
                    </CardHeader>
                    <CardContent>
                        {recentActivity?.length ? (
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>No. pesanan</TableHead>
                                            <TableHead>Pemesan</TableHead>
                                            <TableHead>Jenis</TableHead>
                                            <TableHead>Tanggal pemesanan</TableHead>
                                            <TableHead className="text-right">
                                                Total
                                            </TableHead>
                                            <TableHead className="text-right">
                                                Status
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {recentActivity.map((activity) => (
                                            <TableRow key={activity.id}>
                                                <TableCell className="font-mono text-xs whitespace-nowrap text-muted-foreground">
                                                    {activity.order_number ??
                                                        '-'}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-medium">
                                                        {activity.nama_pemesan ??
                                                            activity.buyer
                                                                ?.username ??
                                                            '-'}
                                                    </div>
                                                    {activity.buyer
                                                        ?.branch_name && (
                                                        <div className="text-xs text-muted-foreground">
                                                            {
                                                                activity.buyer
                                                                    .branch_name
                                                            }
                                                        </div>
                                                    )}
                                                </TableCell>
                                                <TableCell className="whitespace-nowrap text-muted-foreground capitalize">
                                                    {activity.jenis_pesanan ??
                                                        '-'}
                                                </TableCell>
                                                <TableCell className="whitespace-nowrap text-muted-foreground">
                                                    {formatDate(
                                                        activity.created_at,
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                                                    {formatCurrency(
                                                        activity.total_amount,
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <StatusBadge
                                                        status={activity.status}
                                                    />
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <Empty className="border">
                                <EmptyHeader>
                                    <EmptyMedia variant="icon">
                                        <Package />
                                    </EmptyMedia>
                                    <EmptyTitle>Belum ada pesanan</EmptyTitle>
                                    <EmptyDescription>
                                        Tidak ada transaksi yang cocok dengan
                                        filter saat ini.
                                    </EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Dialog open={isPhoneModalOpen} onOpenChange={setIsPhoneModalOpen}>
                <DialogContent
                    className="sm:max-w-md"
                    onPointerDownOutside={(e) => e.preventDefault()}
                    onEscapeKeyDown={(e) => e.preventDefault()}
                >
                    <DialogHeader>
                        <DialogTitle>Verifikasi nomor WhatsApp</DialogTitle>
                        <DialogDescription>
                            Lengkapi nomor WhatsApp Anda agar notifikasi pesanan
                            dapat dikirim.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submitPhone} className="grid gap-4">
                        <Alert>
                            <AlertCircle />
                            <AlertDescription>
                                Gunakan nomor laundry yang tertera pada tablet
                                kasir.
                            </AlertDescription>
                        </Alert>

                        <div className="grid gap-2">
                            <Label htmlFor="phone">Nomor WhatsApp aktif</Label>
                            <Input
                                id="phone"
                                name="phone"
                                placeholder="Contoh: 0812XXXXXXXX"
                                value={phoneData.phone}
                                onChange={(e) =>
                                    setPhoneData('phone', e.target.value)
                                }
                                aria-invalid={Boolean(phoneErrors.phone)}
                                required
                                autoFocus
                            />
                            {phoneErrors.phone && (
                                <p className="text-sm text-destructive">
                                    {phoneErrors.phone}
                                </p>
                            )}
                        </div>

                        <div className="flex items-start gap-3">
                            <Checkbox
                                id="has_verified_phone"
                                name="has_verified_phone"
                                checked={phoneData.has_verified_phone}
                                onCheckedChange={(checked) =>
                                    setPhoneData(
                                        'has_verified_phone',
                                        checked === true,
                                    )
                                }
                            />
                            <div className="grid gap-1">
                                <Label
                                    htmlFor="has_verified_phone"
                                    className="font-normal"
                                >
                                    Simpan dan jangan tampilkan lagi
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                    Dialog ini tidak akan muncul kembali.
                                </p>
                            </div>
                        </div>

                        <DialogFooter>
                            <Button
                                type="submit"
                                className="w-full"
                                disabled={isSavingPhone || !phoneData.phone}
                            >
                                {isSavingPhone && <Spinner />}
                                Simpan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dasbor',
            href: dashboard.url(),
        },
    ],
};
