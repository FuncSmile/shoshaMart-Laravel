<?php

namespace App\Exports;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Maatwebsite\Excel\Concerns\Exportable;
use Maatwebsite\Excel\Concerns\FromQuery;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithEvents;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithMapping;
use Maatwebsite\Excel\Concerns\WithTitle;
use Maatwebsite\Excel\Events\AfterSheet;
use Maatwebsite\Excel\Events\BeforeSheet;

/**
 * Rekap Barang export: one row per order item with tanggal, nama barang,
 * nama pemesan, and kuantitas, followed by a TOTAL row.
 *
 * Rows are streamed straight from the query so large exports stay memory
 * friendly. The total is computed with its own aggregate rather than a
 * spreadsheet formula, because CSV consumers cannot evaluate formulas.
 */
class ItemSummaryExport implements FromQuery, ShouldAutoSize, WithEvents, WithHeadings, WithMapping, WithTitle
{
    use Exportable;

    protected Builder $query;

    protected int $rowNumber = 0;

    protected int $totalQuantity = 0;

    public function __construct(Builder $query)
    {
        $this->query = $query;
    }

    public function query(): Builder
    {
        return $this->query;
    }

    public function title(): string
    {
        return 'REKAP BARANG';
    }

    public function headings(): array
    {
        return ['No', 'Tanggal', 'Nama Barang', 'Nama Pemesan', 'Kuantitas'];
    }

    public function map($row): array
    {
        $quantity = (int) $row->total_quantity;

        $this->totalQuantity += $quantity;

        return [
            ++$this->rowNumber,
            Carbon::parse($row->order_date)->setTimezone('Asia/Jakarta')->format('d/m/Y'),
            $row->product_name ?: 'Produk Terhapus',
            $row->branch_name ?: ($row->buyer_username ?: '-'),
            $quantity,
        ];
    }

    /**
     * @return array<string, callable>
     */
    public function registerEvents(): array
    {
        return [
            // Reset counters so a reused export instance never carries totals over.
            BeforeSheet::class => function () {
                $this->rowNumber = 0;
                $this->totalQuantity = 0;
            },

            AfterSheet::class => function (AfterSheet $event) {
                $sheet = $event->sheet->getDelegate();

                $totalRow = $sheet->getHighestRow() + 1;

                $sheet->setCellValue("D{$totalRow}", 'TOTAL');
                $sheet->setCellValue("E{$totalRow}", $this->totalQuantity);

                $sheet->getStyle("A1:E{$totalRow}")->getFont()->setBold(true);
                $sheet->getStyle("E2:E{$totalRow}")->getNumberFormat()->setFormatCode('#,##0');
            },
        ];
    }
}
