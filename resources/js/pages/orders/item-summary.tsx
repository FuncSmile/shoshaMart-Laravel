import { Head, router, usePage } from '@inertiajs/react';
import {
    Boxes,
    Calculator,
    CheckCircle,
    ChevronDown,
    ChevronRight,
    Download,
    FileSpreadsheet,
    FileText,
    Filter,
    Info,
    Package,
    Search,
    ShoppingCart,
    TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { itemSummary, itemSummaryExport } from '@/routes/orders/index';

interface BranchBreakdown {
    buyer_id: string;
    branch: string;
    quantity: number;
    value: number;
    orders_count: number;
}

interface ProductSummary {
    product_id: string;
    name: string;
    sku: string | null;
    satuan_barang: string | null;
    total_quantity: number;
    total_value: number;
    orders_count: number;
    branches: BranchBreakdown[];
}

interface ItemSummaryPageProps {
    summary: ProductSummary[];
    stats: {
        products_count: number;
        total_quantity: number;
        total_value: number;
        orders_count: number;
    };
    tiers: { id: string; name: string }[];
    availableTypes: string[];
    hasAnyData: boolean;
    filters: {
        start_date: string | null;
        end_date: string | null;
        jenis_pesanan: string;
        tier_id: string;
        print_status: string;
    };
}

export default function ItemSummary() {
    const { summary, stats, tiers, availableTypes, hasAnyData, filters } =
        usePage().props as unknown as ItemSummaryPageProps;

    const [startDate, setStartDate] = useState(filters.start_date || '');
    const [endDate, setEndDate] = useState(filters.end_date || '');
    const [jenisPesanan, setJenisPesanan] = useState(
        filters.jenis_pesanan || 'ALL',
    );
    const [tierId, setTierId] = useState(filters.tier_id || 'ALL');
    const [printStatus, setPrintStatus] = useState(
        filters.print_status || 'UNPRINTED',
    );
    const [search, setSearch] = useState('');
    const [expanded, setExpanded] = useState<Set<string>>(new Set());

    // The export always sends every filter value explicitly, so the file matches
    // the table on screen even when a filter is set back to "semua".
    const buildFilterQuery = () => ({
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        jenis_pesanan: jenisPesanan,
        tier_id: tierId,
        print_status: printStatus,
    });

    const handleFilter = () => {
        const query = buildFilterQuery();

        router.get(
            itemSummary.url({
                query: {
                    start_date: query.start_date,
                    end_date: query.end_date,
                    jenis_pesanan:
                        query.jenis_pesanan !== 'ALL'
                            ? query.jenis_pesanan
                            : undefined,
                    tier_id:
                        query.tier_id !== 'ALL' ? query.tier_id : undefined,
                    print_status:
                        query.print_status !== 'UNPRINTED'
                            ? query.print_status
                            : undefined,
                },
            }),
            {},
            {
                preserveState: true,
                replace: true,
            },
        );
    };

    const handleExport = (format: 'excel' | 'csv') => {
        const url = new URL(window.location.origin + itemSummaryExport.url());

        url.searchParams.set('format', format);

        const query = buildFilterQuery();

        if (query.start_date) {
            url.searchParams.set('start_date', query.start_date);
        }

        if (query.end_date) {
            url.searchParams.set('end_date', query.end_date);
        }

        url.searchParams.set('jenis_pesanan', query.jenis_pesanan);
        url.searchParams.set('tier_id', query.tier_id);
        url.searchParams.set('print_status', query.print_status);

        window.location.href = url.toString();
    };

    const toggleExpand = (productId: string) => {
        setExpanded((prev) => {
            const next = new Set(prev);

            if (next.has(productId)) {
                next.delete(productId);
            } else {
                next.add(productId);
            }

            return next;
        });
    };

    const filteredSummary = useMemo(() => {
        if (!search.trim()) {
            return summary;
        }

        const term = search.toLowerCase();

        return summary.filter(
            (row) =>
                row.name.toLowerCase().includes(term) ||
                (row.sku ?? '').toLowerCase().includes(term),
        );
    }, [summary, search]);

    // Grand totals follow the visible (searched) rows so the footer never
    // contradicts what is displayed on screen.
    const visibleTotals = useMemo(
        () => ({
            quantity: filteredSummary.reduce(
                (acc, row) => acc + row.total_quantity,
                0,
            ),
            value: filteredSummary.reduce(
                (acc, row) => acc + row.total_value,
                0,
            ),
        }),
        [filteredSummary],
    );

    return (
        <div className="flex flex-col gap-6 p-4 sm:p-6">
            <Head title="Rekap Barang Pesanan" />

            {/* Header & Filters */}
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
                        <Calculator className="h-6 w-6 text-primary" />
                        Rekap Barang Pesanan
                    </h1>
                    <p className="text-muted-foreground">
                        Total kuantitas per produk dari pesanan yang telah
                        disetujui (default: belum dicetak).
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3 shadow-sm">
                    <div className="grid gap-1.5">
                        <Label htmlFor="print_status" className="text-xs">
                            Status Cetak
                        </Label>
                        <Select
                            value={printStatus}
                            onValueChange={setPrintStatus}
                        >
                            <SelectTrigger className="h-9 w-[150px]">
                                <SelectValue placeholder="Status Cetak" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="UNPRINTED">
                                    Belum Dicetak
                                </SelectItem>
                                <SelectItem value="PRINTED">
                                    Sudah Dicetak
                                </SelectItem>
                                <SelectItem value="ALL">Semua</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid gap-1.5">
                        <Label htmlFor="jenis_pesanan" className="text-xs">
                            Jenis Pesanan
                        </Label>
                        <Select
                            value={jenisPesanan}
                            onValueChange={setJenisPesanan}
                        >
                            <SelectTrigger className="h-9 w-[150px]">
                                <SelectValue placeholder="Jenis" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Semua Jenis</SelectItem>
                                {availableTypes.map((type) => (
                                    <SelectItem key={type} value={type}>
                                        {type}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid gap-1.5">
                        <Label htmlFor="tier_id" className="text-xs">
                            Tier
                        </Label>
                        <Select value={tierId} onValueChange={setTierId}>
                            <SelectTrigger className="h-9 w-[140px]">
                                <SelectValue placeholder="Pilih Tier" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">Semua Tier</SelectItem>
                                {tiers.map((tier) => (
                                    <SelectItem key={tier.id} value={tier.id}>
                                        {tier.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid gap-1.5">
                        <Label htmlFor="start_date" className="text-xs">
                            Dari
                        </Label>
                        <Input
                            id="start_date"
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="h-9 w-[140px]"
                        />
                    </div>
                    <div className="grid gap-1.5">
                        <Label htmlFor="end_date" className="text-xs">
                            Sampai
                        </Label>
                        <Input
                            id="end_date"
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="h-9 w-[140px]"
                        />
                    </div>
                    <Button
                        onClick={handleFilter}
                        size="sm"
                        className="mt-5 h-9"
                    >
                        <Filter className="mr-2 h-4 w-4" />
                        Filter
                    </Button>
                    <div className="mt-5">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-9 w-full"
                                    disabled={!hasAnyData}
                                    title={
                                        hasAnyData
                                            ? undefined
                                            : 'Tidak ada data untuk diekspor'
                                    }
                                >
                                    <Download className="mr-2 h-4 w-4" />
                                    Export
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                    onSelect={() => handleExport('excel')}
                                >
                                    <FileSpreadsheet className="h-4 w-4" />
                                    Excel (.xlsx)
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onSelect={() => handleExport('csv')}
                                >
                                    <FileText className="h-4 w-4" />
                                    CSV (.csv)
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>
            </div>

            {/* Info banner: make the counting rule explicit */}
            <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
                <Info className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                    <span className="font-semibold">
                        Hanya pesanan yang sudah diterima admin yang dihitung
                    </span>{' '}
                    — status{' '}
                    <Badge
                        variant="outline"
                        className="mx-0.5 border-blue-300 text-blue-700 dark:text-blue-200"
                    >
                        APPROVED
                    </Badge>
                    <Badge
                        variant="outline"
                        className="mx-0.5 border-blue-300 text-blue-700 dark:text-blue-200"
                    >
                        PAID
                    </Badge>
                    <Badge
                        variant="outline"
                        className="mx-0.5 border-blue-300 text-blue-700 dark:text-blue-200"
                    >
                        VERIFIED
                    </Badge>
                    . Pesanan pending, ditolak, dibatalkan, atau dihapus tidak
                    termasuk dalam total.
                    {printStatus === 'UNPRINTED' && (
                        <>
                            {' '}
                            Saat ini hanya menampilkan pesanan yang{' '}
                            <span className="font-semibold">belum dicetak</span>
                            .
                        </>
                    )}
                    {printStatus === 'PRINTED' && (
                        <>
                            {' '}
                            Saat ini hanya menampilkan pesanan yang{' '}
                            <span className="font-semibold">sudah dicetak</span>
                            .
                        </>
                    )}
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                <Card className="overflow-hidden border border-none border-violet-100 bg-gradient-to-br from-violet-500/10 to-violet-600/5 shadow-sm">
                    <CardHeader className="pb-2">
                        <CardTitle className="flex items-center gap-2 text-sm font-medium text-violet-600 uppercase">
                            <Package className="h-4 w-4" />
                            Jenis Produk
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-violet-700">
                            {stats.products_count.toLocaleString('id-ID')}
                        </div>
                        <p className="mt-1 text-xs text-violet-600/70">
                            Produk berbeda yang dipesan
                        </p>
                    </CardContent>
                </Card>

                <Card className="overflow-hidden border border-none border-blue-100 bg-gradient-to-br from-blue-500/10 to-blue-600/5 shadow-sm">
                    <CardHeader className="pb-2">
                        <CardTitle className="flex items-center gap-2 text-sm font-medium text-blue-600 uppercase">
                            <Boxes className="h-4 w-4" />
                            Total Barang
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-blue-700">
                            {stats.total_quantity.toLocaleString('id-ID')}
                        </div>
                        <p className="mt-1 text-xs text-blue-600/70">
                            Akumulasi seluruh kuantitas
                        </p>
                    </CardContent>
                </Card>

                <Card className="overflow-hidden border border-none border-amber-100 bg-gradient-to-br from-amber-500/10 to-amber-600/5 shadow-sm">
                    <CardHeader className="pb-2">
                        <CardTitle className="flex items-center gap-2 text-sm font-medium text-amber-600 uppercase">
                            <ShoppingCart className="h-4 w-4" />
                            Pesanan Dihitung
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-amber-700">
                            {stats.orders_count.toLocaleString('id-ID')}
                        </div>
                        <p className="mt-1 text-xs text-amber-600/70">
                            Pesanan diterima pada periode ini
                        </p>
                    </CardContent>
                </Card>

                <Card className="overflow-hidden border border-none border-green-100 bg-gradient-to-br from-green-500/10 to-green-600/5 shadow-sm">
                    <CardHeader className="pb-2">
                        <CardTitle className="flex items-center gap-2 text-sm font-medium text-green-600 uppercase">
                            <TrendingUp className="h-4 w-4" />
                            Total Nilai
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-green-700">
                            Rp {stats.total_value.toLocaleString('id-ID')}
                        </div>
                        <p className="mt-1 text-xs text-green-600/70">
                            Nilai seluruh barang diterima
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Product Summary Table */}
            <Card className="border-none bg-card/50 shadow-sm backdrop-blur-sm">
                <CardHeader className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div>
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <Boxes className="h-5 w-5 text-primary" />
                            Total per Produk
                        </CardTitle>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Klik baris produk untuk melihat rincian per cabang.
                        </p>
                    </div>
                    <div className="relative w-full md:w-72">
                        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Cari produk / SKU..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="h-9 pl-9"
                        />
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="overflow-hidden overflow-x-auto rounded-xl border bg-background">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50">
                                <tr className="border-b text-left font-medium">
                                    <th className="w-8 p-3"></th>
                                    <th className="p-3">Produk</th>
                                    <th className="p-3">Satuan</th>
                                    <th className="p-3 text-right">Pesanan</th>
                                    <th className="p-3 text-right">
                                        Total Kuantitas
                                    </th>
                                    <th className="p-3 text-right">
                                        Total Nilai
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {filteredSummary.length > 0 ? (
                                    filteredSummary.map((row) => (
                                        <>
                                            <tr
                                                key={row.product_id}
                                                className="cursor-pointer transition-colors hover:bg-muted/30"
                                                onClick={() =>
                                                    toggleExpand(row.product_id)
                                                }
                                            >
                                                <td className="p-3 text-muted-foreground">
                                                    {expanded.has(
                                                        row.product_id,
                                                    ) ? (
                                                        <ChevronDown className="h-4 w-4" />
                                                    ) : (
                                                        <ChevronRight className="h-4 w-4" />
                                                    )}
                                                </td>
                                                <td className="p-3">
                                                    <div className="font-bold tracking-tight uppercase">
                                                        {row.name}
                                                    </div>
                                                    {row.sku && (
                                                        <div className="text-xs font-medium text-muted-foreground">
                                                            {row.sku}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="p-3">
                                                    <Badge
                                                        variant="secondary"
                                                        className="uppercase"
                                                    >
                                                        {row.satuan_barang ||
                                                            '-'}
                                                    </Badge>
                                                </td>
                                                <td className="p-3 text-right text-muted-foreground">
                                                    {row.orders_count.toLocaleString(
                                                        'id-ID',
                                                    )}
                                                </td>
                                                <td className="p-3 text-right">
                                                    <span className="text-lg font-black text-primary">
                                                        {row.total_quantity.toLocaleString(
                                                            'id-ID',
                                                        )}
                                                    </span>
                                                    {row.satuan_barang && (
                                                        <span className="ml-1 text-xs text-muted-foreground uppercase">
                                                            {row.satuan_barang}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="p-3 text-right font-semibold">
                                                    Rp{' '}
                                                    {row.total_value.toLocaleString(
                                                        'id-ID',
                                                    )}
                                                </td>
                                            </tr>

                                            {expanded.has(row.product_id) &&
                                                row.branches.map((branch) => (
                                                    <tr
                                                        key={`${row.product_id}-${branch.buyer_id}`}
                                                        className="bg-muted/20 text-xs"
                                                    >
                                                        <td className="p-2"></td>
                                                        <td
                                                            className="p-2 pl-8"
                                                            colSpan={2}
                                                        >
                                                            <span className="font-semibold text-muted-foreground uppercase">
                                                                ↳{' '}
                                                                {branch.branch}
                                                            </span>
                                                        </td>
                                                        <td className="p-2 text-right text-muted-foreground">
                                                            {branch.orders_count.toLocaleString(
                                                                'id-ID',
                                                            )}
                                                        </td>
                                                        <td className="p-2 text-right font-bold">
                                                            {branch.quantity.toLocaleString(
                                                                'id-ID',
                                                            )}
                                                        </td>
                                                        <td className="p-2 text-right text-muted-foreground">
                                                            Rp{' '}
                                                            {branch.value.toLocaleString(
                                                                'id-ID',
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                        </>
                                    ))
                                ) : (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="p-10 text-center text-muted-foreground"
                                        >
                                            <CheckCircle className="mx-auto mb-2 h-8 w-8 opacity-40" />
                                            {search
                                                ? 'Tidak ada produk yang cocok dengan pencarian.'
                                                : 'Belum ada barang dari pesanan yang diterima pada periode ini.'}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                            {filteredSummary.length > 0 && (
                                <tfoot className="border-t-2 bg-muted/50">
                                    <tr className="font-bold">
                                        <td className="p-3" colSpan={4}>
                                            GRAND TOTAL
                                            {search ? ' (hasil pencarian)' : ''}
                                            <span className="ml-2 text-xs font-normal text-muted-foreground">
                                                {filteredSummary.length} produk
                                            </span>
                                        </td>
                                        <td className="p-3 text-right text-lg font-black text-primary">
                                            {visibleTotals.quantity.toLocaleString(
                                                'id-ID',
                                            )}
                                        </td>
                                        <td className="p-3 text-right">
                                            Rp{' '}
                                            {visibleTotals.value.toLocaleString(
                                                'id-ID',
                                            )}
                                        </td>
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

ItemSummary.layout = {
    breadcrumbs: [
        {
            title: 'Rekap Barang',
            href: '/orders-summary',
        },
    ],
};
