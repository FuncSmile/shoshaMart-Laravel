<?php

namespace App\Http\Controllers;

use App\Exports\ItemSummaryExport;
use App\Exports\OrdersExport;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderType;
use App\Models\Tier;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Maatwebsite\Excel\Excel as ExcelWriter;
use Maatwebsite\Excel\Facades\Excel;

class ReportController extends Controller
{
    /**
     * Rekap Barang: aggregated quantity per product across accepted orders,
     * with a per-branch breakdown so the totals can be verified.
     */
    public function itemSummary(Request $request)
    {
        if (! $request->user()->isSuperAdmin()) {
            abort(403);
        }

        $request->validate([
            'start_date' => 'nullable|date_format:Y-m-d',
            'end_date' => 'nullable|date_format:Y-m-d',
            'jenis_pesanan' => 'nullable|string',
            'tier_id' => 'nullable|string',
            'print_status' => 'nullable|in:UNPRINTED,PRINTED,ALL',
        ]);

        $startDate = $request->input('start_date');
        $endDate = $request->input('end_date');
        $jenisPesanan = $request->input('jenis_pesanan', 'ALL');
        $tierId = $request->input('tier_id', 'ALL');
        $printStatus = $request->input('print_status', 'UNPRINTED');

        $applyOrderFilters = function ($query, string $prefix = '') use ($jenisPesanan, $tierId, $startDate, $endDate, $printStatus) {
            return $query
                ->when($jenisPesanan && $jenisPesanan !== 'ALL', fn ($q) => $q->where("{$prefix}jenis_pesanan", $jenisPesanan))
                ->when($tierId && $tierId !== 'ALL', fn ($q) => $q->where("{$prefix}tier_id", $tierId))
                ->when($printStatus === 'UNPRINTED', fn ($q) => $q->where("{$prefix}is_printed", false))
                ->when($printStatus === 'PRINTED', fn ($q) => $q->where("{$prefix}is_printed", true))
                ->when($startDate, fn ($q) => $q->where("{$prefix}created_at", '>=', Carbon::createFromFormat('Y-m-d', $startDate, 'Asia/Jakarta')->startOfDay()->utc()))
                ->when($endDate, fn ($q) => $q->where("{$prefix}created_at", '<=', Carbon::createFromFormat('Y-m-d', $endDate, 'Asia/Jakarta')->endOfDay()->utc()));
        };

        // Single query grouped by (product, buyer). Product totals are derived
        // from these same rows, so the breakdown always adds up to the total.
        $rows = $applyOrderFilters(
            OrderItem::query()
                ->join('orders', 'orders.id', '=', 'order_items.order_id')
                ->join('users', 'users.id', '=', 'orders.buyer_id')
                ->leftJoin('products', 'products.id', '=', 'order_items.product_id')
                ->whereIn('orders.status', Order::ACCEPTED_STATUSES)
                ->whereNull('orders.deleted_at'),
            'orders.'
        )
            ->groupBy('order_items.product_id', 'orders.buyer_id')
            ->selectRaw('
                order_items.product_id,
                orders.buyer_id,
                MIN(products.name) as product_name,
                MIN(products.sku) as product_sku,
                MIN(products.satuan_barang) as satuan_barang,
                MIN(users.username) as buyer_username,
                MIN(users.branch_name) as branch_name,
                SUM(order_items.quantity) as total_quantity,
                SUM(order_items.subtotal) as total_value,
                COUNT(DISTINCT order_items.order_id) as orders_count
            ')
            ->get();

        $summary = $rows->groupBy('product_id')->map(function ($group) {
            $first = $group->first();

            return [
                'product_id' => $first->product_id,
                'name' => $first->product_name ?? 'Produk Terhapus',
                'sku' => $first->product_sku,
                'satuan_barang' => $first->satuan_barang,
                'total_quantity' => (int) $group->sum('total_quantity'),
                'total_value' => (float) $group->sum('total_value'),
                'orders_count' => (int) $group->sum('orders_count'),
                'branches' => $group->map(fn ($row) => [
                    'buyer_id' => $row->buyer_id,
                    'branch' => $row->branch_name ?: $row->buyer_username,
                    'quantity' => (int) $row->total_quantity,
                    'value' => (float) $row->total_value,
                    'orders_count' => (int) $row->orders_count,
                ])->sortByDesc('quantity')->values(),
            ];
        })->sortByDesc('total_quantity')->values();

        $acceptedOrdersCount = $applyOrderFilters(
            Order::query()->whereIn('status', Order::ACCEPTED_STATUSES)
        )->count();

        return Inertia::render('orders/item-summary', [
            'hasAnyData' => $rows->isNotEmpty(),
            'summary' => $summary,
            'stats' => [
                'products_count' => $summary->count(),
                'total_quantity' => (int) $summary->sum('total_quantity'),
                'total_value' => (float) $summary->sum('total_value'),
                'orders_count' => $acceptedOrdersCount,
            ],
            'tiers' => Tier::select(['id', 'name'])->get(),
            'availableTypes' => OrderType::orderBy('name')->pluck('name'),
            'filters' => [
                'start_date' => $startDate,
                'end_date' => $endDate,
                'jenis_pesanan' => $jenisPesanan,
                'tier_id' => $tierId,
                'print_status' => $printStatus,
            ],
        ]);
    }

    /**
     * Export Rekap Barang as Excel or CSV, honouring the same filters as the
     * summary page. Columns: tanggal, nama barang, nama pemesan, kuantitas.
     */
    public function exportItemSummary(Request $request)
    {
        if (! $request->user()->isSuperAdmin()) {
            abort(403);
        }

        $request->validate([
            'format' => 'required|in:excel,csv',
            'start_date' => 'nullable|date_format:Y-m-d',
            'end_date' => 'nullable|date_format:Y-m-d',
            'jenis_pesanan' => 'nullable|string',
            'tier_id' => 'nullable|string',
            'print_status' => 'nullable|in:UNPRINTED,PRINTED,ALL',
        ]);

        $format = $request->input('format');
        $rowsQuery = $this->itemSummaryExportQuery($request->all());

        if (! (clone $rowsQuery)->exists()) {
            return back()->with('error', 'Tidak ada data rekap barang yang ditemukan untuk filter ini.');
        }

        $filename = $this->itemSummaryFilename(
            $request->input('start_date'),
            $request->input('end_date')
        );

        $export = new ItemSummaryExport($rowsQuery);

        if ($format === 'csv') {
            // Excel::download already streams a temporary file and cleans it up,
            // so CSV gets the same memory friendly path as xlsx.
            return Excel::download($export, "{$filename}.csv", ExcelWriter::CSV, [
                'Content-Type' => 'text/csv',
            ]);
        }

        return Excel::download($export, "{$filename}.xlsx");
    }

    /**
     * Item rows for the Rekap Barang export: one row per order + product, so the
     * same product ordered twice in one order collapses into a single line.
     *
     * Uses the same filter rules as itemSummary() so the downloaded file always
     * matches what the user sees on screen. Rejected, pending and cancelled
     * orders are excluded via Order::ACCEPTED_STATUSES.
     */
    public function itemSummaryExportQuery(array $filters): Builder
    {
        $jenisPesanan = $filters['jenis_pesanan'] ?? 'ALL';
        $tierId = $filters['tier_id'] ?? 'ALL';
        $printStatus = $filters['print_status'] ?? 'ALL';
        $startDate = $filters['start_date'] ?? null;
        $endDate = $filters['end_date'] ?? null;

        return OrderItem::query()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->leftJoin('products', 'products.id', '=', 'order_items.product_id')
            ->leftJoin('users', 'users.id', '=', 'orders.buyer_id')
            ->whereIn('orders.status', Order::ACCEPTED_STATUSES)
            ->whereNull('orders.deleted_at')
            ->when($jenisPesanan !== 'ALL', fn ($q) => $q->where('orders.jenis_pesanan', $jenisPesanan))
            ->when($tierId !== 'ALL', fn ($q) => $q->where('orders.tier_id', $tierId))
            ->when($printStatus === 'UNPRINTED', fn ($q) => $q->where('orders.is_printed', false))
            ->when($printStatus === 'PRINTED', fn ($q) => $q->where('orders.is_printed', true))
            ->when($startDate, fn ($q) => $q->where('orders.created_at', '>=', Carbon::createFromFormat('Y-m-d', $startDate, 'Asia/Jakarta')->startOfDay()->utc()))
            ->when($endDate, fn ($q) => $q->where('orders.created_at', '<=', Carbon::createFromFormat('Y-m-d', $endDate, 'Asia/Jakarta')->endOfDay()->utc()))
            ->groupBy('orders.id', 'order_items.product_id')
            ->selectRaw('
                orders.created_at as order_date,
                MIN(products.name) as product_name,
                MIN(users.username) as buyer_username,
                MIN(users.branch_name) as branch_name,
                SUM(order_items.quantity) as total_quantity
            ')
            ->orderBy('orders.created_at')
            ->orderBy('products.name');
    }

    /**
     * Build a readable export filename from the active date range.
     */
    protected function itemSummaryFilename(?string $startDate, ?string $endDate): string
    {
        $suffix = now()->format('Y-m-d');

        if ($startDate && $endDate) {
            $suffix = "{$startDate}_SD_{$endDate}";
        } elseif ($startDate) {
            $suffix = "SEJAK_{$startDate}";
        } elseif ($endDate) {
            $suffix = "SAMPAI_{$endDate}";
        }

        return 'REKAP-BARANG-'.$suffix;
    }

    public function exportOrders(Request $request)
    {
        if (! $request->user()->isSuperAdmin()) {
            abort(403);
        }

        $request->validate([
            'format' => 'required|in:pdf,excel',
            'jenis_pesanan' => 'nullable|string',
            'tier_id' => 'nullable|string',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
        ]);

        $format = $request->input('format');
        $jenisPesanan = $request->input('jenis_pesanan');
        $tierId = $request->input('tier_id');
        $startDate = $request->input('start_date');
        $endDate = $request->input('end_date');

        $tierName = 'SEMUA TIER';
        if ($tierId && $tierId !== 'ALL') {
            $tier = Tier::find($tierId);
            $tierName = $tier ? $tier->name : "TIER ID: {$tierId}";
        }

        $query = Order::with(['buyer:id,username,branch_name', 'items.product:id,name,sku,satuan_barang'])
            ->withCount('items')
            ->whereIn('status', ['APPROVED', 'paid', 'verified'])
            ->latest();

        if ($jenisPesanan && $jenisPesanan !== 'ALL') {
            $query->where('jenis_pesanan', $jenisPesanan);
        }

        if ($tierId && $tierId !== 'ALL') {
            $query->where('tier_id', $tierId);
        }

        if ($startDate) {
            $query->where('created_at', '>=', Carbon::createFromFormat('Y-m-d', $startDate, 'Asia/Jakarta')->startOfDay()->utc());
        }

        if ($endDate) {
            $query->where('created_at', '<=', Carbon::createFromFormat('Y-m-d', $endDate, 'Asia/Jakarta')->endOfDay()->utc());
        }

        $orders = $query->get();

        if ($orders->isEmpty()) {
            return back()->with('error', 'Tidak ada data pesanan yang ditemukan untuk laporan ini.');
        }

        $dateSuffix = now()->format('Y-m-d');
        if ($startDate && $endDate) {
            $dateSuffix = "{$startDate}_SD_{$endDate}";
        } elseif ($startDate) {
            $dateSuffix = "SEJAK_{$startDate}";
        } elseif ($endDate) {
            $dateSuffix = "SAMPAI_{$endDate}";
        }

        $filename = 'LAPORAN-PESANAN-'.($jenisPesanan !== 'ALL' ? strtoupper($jenisPesanan).'-' : '').$dateSuffix;

        if ($format === 'pdf') {
            $groupedOrders = $orders->groupBy('buyer_id')->sortBy(function ($branchOrders) {
                return strtolower($branchOrders->first()->buyer->branch_name ?? $branchOrders->first()->buyer->username);
            });
            $pdf = Pdf::loadView('reports.orders', compact('groupedOrders', 'jenisPesanan', 'tierName'));
            $pdf->setPaper('a4', 'portrait');

            return $pdf->stream("{$filename}.pdf");
        }

        return Excel::download(new OrdersExport($orders, $tierName), "{$filename}.xlsx");
    }
}
