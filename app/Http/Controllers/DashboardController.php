<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Tier;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $request->validate([
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
        ]);

        $user = $request->user();

        $startDate = $request->filled('start_date')
            ? Carbon::parse($request->start_date)->startOfDay()
            : null;
        $endDate = $request->filled('end_date')
            ? Carbon::parse($request->end_date)->endOfDay()
            : null;

        // Base query for orders based on role
        $query = Order::query();

        if ($user->role === 'ADMIN_TIER') {
            if (empty($user->tier_id)) {
                $query->whereRaw('1 = 0');
            } else {
                $query->where('tier_id', $user->tier_id);
            }
        } elseif ($user->role === 'BUYER') {
            // Buyers only see their own dashboard (already logic is separate but for safety)
            $query->where('buyer_id', $user->id);

            $buyerOrders = $user->orders()->latest()->get();

            return Inertia::render('dashboard', [
                'stats' => [
                    ['title' => 'Pesanan Saya', 'value' => $buyerOrders->count(), 'icon' => 'package', 'color' => 'text-blue-600'],
                    ['title' => 'Tier Saya', 'value' => $user->tier->name ?? 'None', 'icon' => 'trending-up', 'color' => 'text-emerald-600'],
                    ['title' => 'Cabang', 'value' => $user->branch_name ?? 'Pusat', 'icon' => 'layout-dashboard', 'color' => 'text-amber-600'],
                ],
                'recentActivity' => $buyerOrders->take(5),
                'filters' => [
                    'branch_name' => '',
                    'jenis_pesanan' => '',
                    'status' => '',
                    'tier_id' => '',
                    'start_date' => '',
                    'end_date' => '',
                ],
                'options' => [
                    'branches' => [],
                    'types' => [],
                    'statuses' => [],
                    'tiers' => [],
                ],
            ]);
        }

        // --- FILTERING ---
        if ($request->filled('branch_name')) {
            $buyerIds = User::where('branch_name', $request->branch_name)->pluck('id');
            $query->whereIn('buyer_id', $buyerIds);
        }

        if ($request->filled('jenis_pesanan')) {
            $query->where('jenis_pesanan', $request->jenis_pesanan);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        // Hanya SUPERADMIN yang bisa memilih tier; ADMIN_TIER sudah terkunci
        // ke tier-nya sendiri di atas, jadi filter ini diabaikan untuk mereka.
        if ($request->filled('tier_id') && $user->role === 'SUPERADMIN') {
            $query->where('tier_id', $request->tier_id);
        }

        if ($startDate) {
            $query->where('created_at', '>=', $startDate);
        }

        if ($endDate) {
            $query->where('created_at', '<=', $endDate);
        }

        // --- STATISTICS ---
        $stats = [
            [
                'title' => 'Total Pesanan',
                'value' => (clone $query)->count(),
                'icon' => 'shopping-bag',
                'color' => 'text-blue-600',
            ],
            [
                'title' => 'Total Penjualan',
                'value' => 'Rp '.number_format((clone $query)->sum('total_amount'), 0, ',', '.'),
                'icon' => 'trending-up',
                'color' => 'text-emerald-600',
            ],
            [
                'title' => 'Pending',
                'value' => (clone $query)->where('status', 'PENDING')->count(),
                'icon' => 'clock',
                'color' => 'text-amber-600',
            ],
        ];

        // --- CHART DATA --- mengikuti rentang tanggal terpilih, default 30 hari terakhir.
        // Dibatasi 180 titik agar rentang sangat panjang tetap ringan dan terbaca.
        $chartEnd = ($endDate ?? now())->copy()->startOfDay();
        $chartStart = ($startDate ?? now()->subDays(29))->copy()->startOfDay();

        if ($chartStart->gt($chartEnd)) {
            $chartStart = $chartEnd->copy();
        }

        $chartDays = (int) min($chartStart->diffInDays($chartEnd) + 1, 180);
        $chartStart = $chartEnd->copy()->subDays($chartDays - 1);

        $dailyTotals = (clone $query)
            ->whereBetween('created_at', [$chartStart, $chartEnd->copy()->endOfDay()])
            ->selectRaw('DATE(created_at) as date, SUM(total_amount) as total')
            ->groupBy('date')
            ->pluck('total', 'date');

        $chartData = [];
        for ($i = 0; $i < $chartDays; $i++) {
            $day = $chartStart->copy()->addDays($i);
            $chartData[] = [
                'name' => $day->isoFormat('DD MMM'),
                'total' => $dailyTotals[$day->format('Y-m-d')] ?? 0,
            ];
        }

        // --- FILTER OPTIONS ---
        $branchQuery = User::where('role', 'BUYER');
        if ($user->role === 'ADMIN_TIER') {
            $branchQuery->where('tier_id', $user->tier_id);
        }
        $availableBranches = $branchQuery->whereNotNull('branch_name')
            ->where('branch_name', '!=', '')
            ->distinct()
            ->pluck('branch_name');

        $typeQuery = Order::query();
        if ($user->role === 'ADMIN_TIER') {
            $typeQuery->where('tier_id', $user->tier_id);
        }
        $availableTypes = $typeQuery->where('jenis_pesanan', '!=', '')
            ->whereNotNull('jenis_pesanan')
            ->distinct()
            ->pluck('jenis_pesanan');

        $availableTiers = $user->role === 'SUPERADMIN'
            ? Tier::orderBy('name')->get(['id', 'name'])
            : collect();

        return Inertia::render('dashboard', [
            'stats' => $stats,
            'recentActivity' => (clone $query)->with('buyer')->latest()->take(5)->get(),
            'chartData' => $chartData,
            'filters' => [
                'branch_name' => $request->branch_name,
                'jenis_pesanan' => $request->jenis_pesanan,
                'status' => $request->status,
                'tier_id' => $request->tier_id,
                'start_date' => $request->start_date,
                'end_date' => $request->end_date,
            ],
            'options' => [
                'branches' => $availableBranches,
                'types' => $availableTypes,
                'statuses' => ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'],
                'tiers' => $availableTiers,
            ],
        ]);
    }
}
