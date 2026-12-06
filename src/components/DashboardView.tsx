import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  FileSpreadsheet,
  Printer,
  Receipt,
  Wallet,
} from 'lucide-react';
import { FiscalYearData, SumberDanaType } from '../types/bos';
import { BULAN_NAMES, computeCashBankBalances, formatRupiah } from '../utils/formatters';

interface DashboardViewProps {
  yearData: FiscalYearData;
  filterSemester: 'all' | 1 | 2;
  filterMonth: 'all' | number;
  onSelectMonth: (month: number) => void;
  onSelectSemester: (sem: 'all' | 1 | 2) => void;
  onNavigate: (tab: 'bku' | 'rkas' | 'print' | 'profile') => void;
  onOpenPrintTransaction: (trxId: string) => void;
}

const SUMBER_COLOR_MAP: Record<SumberDanaType, { bar: string; accent: string; soft: string; badge: string }> = {
  Reguler: {
    bar: 'bg-gradient-to-r from-sky-500 to-indigo-500',
    accent: 'text-sky-800',
    soft: 'bg-sky-50',
    badge: 'bg-sky-100 text-sky-800',
  },
  Kinerja: {
    bar: 'bg-gradient-to-r from-emerald-500 to-teal-500',
    accent: 'text-emerald-800',
    soft: 'bg-emerald-50',
    badge: 'bg-emerald-100 text-emerald-800',
  },
  'SiLPA Kinerja': {
    bar: 'bg-gradient-to-r from-amber-500 to-orange-500',
    accent: 'text-amber-800',
    soft: 'bg-amber-50',
    badge: 'bg-amber-100 text-amber-800',
  },
  Lainnya: {
    bar: 'bg-gradient-to-r from-violet-500 to-purple-500',
    accent: 'text-violet-800',
    soft: 'bg-violet-50',
    badge: 'bg-violet-100 text-violet-800',
  },
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  yearData,
  filterSemester,
  filterMonth,
  onSelectMonth,
  onSelectSemester,
  onNavigate,
  onOpenPrintTransaction,
}) => {
  const { transactions, sumberDanaList, rkasItems, tahun, schoolProfile } = yearData;

  const filteredTrx = transactions.filter((t) => {
    if (filterSemester !== 'all' && t.semester !== filterSemester) return false;
    if (filterMonth !== 'all' && t.bulan !== filterMonth) return false;
    return true;
  });

  const balances = computeCashBankBalances(
    transactions,
    sumberDanaList,
    filterSemester,
    filterMonth
  );

  const totalPagu = sumberDanaList.reduce((acc, s) => acc + s.paguAnggaran, 0);
  const totalSaldoAwal = balances.saldoAwal;
  const totalPenerimaan = balances.penerimaanPeriod;
  const totalBelanjaBruto = balances.belanjaPeriod;
  const totalPajak = balances.pajakPeriod;
  const pajakBelumSetor = balances.pajakBelumSetorPeriod;

  const sisaAnggaran = Math.max(0, totalPagu - totalBelanjaBruto);
  const serapanPct = totalPagu > 0 ? Math.min(100, Math.round((totalBelanjaBruto / totalPagu) * 100)) : 0;

  // Monthly totals for chart (all transactions of the year)
  const monthlySpend = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const sum = transactions
      .filter((t) => t.bulan === m && t.jenisTransaksi === 'Belanja')
      .reduce((acc, t) => acc + t.totalBruto, 0);
    return { month: m, label: BULAN_NAMES[idx].slice(0, 3), fullLabel: BULAN_NAMES[idx], total: sum };
  });
  const maxMonthVal = Math.max(...monthlySpend.map((m) => m.total), 1);

  const sem1Total = transactions
    .filter((t) => t.semester === 1 && t.jenisTransaksi === 'Belanja')
    .reduce((acc, t) => acc + t.totalBruto, 0);
  const sem2Total = transactions
    .filter((t) => t.semester === 2 && t.jenisTransaksi === 'Belanja')
    .reduce((acc, t) => acc + t.totalBruto, 0);

  const recentBelanja = filteredTrx.filter((t) => t.jenisTransaksi === 'Belanja').slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Contextual Hero Banner */}
      <div className="bg-gradient-to-r from-teal-700 via-emerald-700 to-sky-700 rounded-2xl p-6 text-white shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-50 bg-white/15 px-3 py-1 rounded-full">
              {schoolProfile.namaSekolah} · NPSN {schoolProfile.npsn} · TA {tahun}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-2 text-balance">
              Dasbor Keuangan &amp; SPJ Dana BOS
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('bku')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-white text-teal-900 hover:bg-teal-50 rounded-xl shadow-xs transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              Kelola &amp; Import BKU
            </button>
            <button
              type="button"
              onClick={() => onNavigate('print')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-amber-400 hover:bg-amber-300 text-slate-900 rounded-xl shadow-xs transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Studio Cetak SPJ
            </button>
          </div>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-white to-sky-50/70 rounded-xl border border-sky-200/80 border-t-4 border-t-sky-500 p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-sky-900">
            <span>Total Pagu Dana BOS</span>
            <span className="p-1.5 rounded-lg bg-sky-100 text-sky-700">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-2">
            {formatRupiah(totalPagu)}
          </div>
          <div className="text-xs text-slate-600 mt-1.5">
            Termasuk SiLPA/Saldo Awal {formatRupiah(totalSaldoAwal)}
          </div>
        </div>

        <div className="bg-gradient-to-br from-white to-emerald-50/70 rounded-xl border border-emerald-200/80 border-t-4 border-t-emerald-500 p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
            <span>Sisa Saldo Kas (Bank &amp; Tunai)</span>
            <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
              <ArrowDownLeft className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 mt-2">
            {formatRupiah(balances.saldoTotalAkhir)}
          </div>
          <div className="text-xs text-slate-600 mt-1.5 font-mono tabular-nums">
            Bank: {formatRupiah(balances.saldoBankAkhir)} · Tunai: {formatRupiah(balances.saldoTunaiAkhir)}
          </div>
        </div>

        <div className="bg-gradient-to-br from-white to-amber-50/70 rounded-xl border border-amber-200/80 border-t-4 border-t-amber-500 p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-amber-900">
            <span>Realisasi Belanja Bruto</span>
            <span className="p-1.5 rounded-lg bg-amber-100 text-amber-700">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-2">
            {formatRupiah(totalBelanjaBruto)}
          </div>
          <div className="text-xs text-slate-600 mt-1.5">
            Serapan {serapanPct}% · Masuk {formatRupiah(totalPenerimaan)} · Sisa {formatRupiah(sisaAnggaran)}
          </div>
        </div>

        <div className="bg-gradient-to-br from-white to-rose-50/70 rounded-xl border border-rose-200/80 border-t-4 border-t-rose-500 p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-rose-900">
            <span>Pajak Dipungut (PPN/PPh)</span>
            <span className="p-1.5 rounded-lg bg-rose-100 text-rose-700">
              <Receipt className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-rose-700 mt-2">
            {formatRupiah(totalPajak)}
          </div>
          <div className="text-xs text-slate-600 mt-1.5">
            {pajakBelumSetor > 0
              ? `Belum setor NTPN: ${formatRupiah(pajakBelumSetor)}`
              : 'Seluruh pajak periode ini telah disetor'}
          </div>
        </div>
      </div>

      {/* Charts & Sumber Dana Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Expenditure Bar Chart */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-sky-600" />
              Grafik Realisasi Belanja Per Bulan (TA {tahun})
            </h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => onSelectSemester('all')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  filterSemester === 'all' ? 'bg-teal-600 text-white shadow-xs' : 'text-slate-600'
                }`}
              >
                1 Tahun
              </button>
              <button
                type="button"
                onClick={() => onSelectSemester(1)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  filterSemester === 1 ? 'bg-sky-600 text-white shadow-xs' : 'text-slate-600'
                }`}
              >
                Sem 1 ({formatRupiah(sem1Total)})
              </button>
              <button
                type="button"
                onClick={() => onSelectSemester(2)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  filterSemester === 2 ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600'
                }`}
              >
                Sem 2 ({formatRupiah(sem2Total)})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-2 items-end h-52 pt-6">
            {monthlySpend.map((m) => {
              const heightPct = m.total > 0 ? Math.max(10, Math.round((m.total / maxMonthVal) * 100)) : 4;
              const isSelected = filterMonth === m.month;
              const isSem1 = m.month <= 6;
              return (
                <button
                  key={m.month}
                  type="button"
                  onClick={() => {
                    onSelectMonth(m.month);
                    onNavigate('bku');
                  }}
                  title={`${m.fullLabel}: ${formatRupiah(m.total)}`}
                  className="group flex flex-col items-center justify-end h-full focus:outline-none"
                >
                  <span className="text-[10px] font-mono tabular-nums text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity mb-1">
                    {m.total > 0 ? `${Math.round(m.total / 1000)}rb` : '0'}
                  </span>
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full max-w-[32px] rounded-t-md transition-all ${
                      m.total === 0
                        ? 'bg-slate-100 group-hover:bg-slate-200'
                        : isSelected
                          ? 'bg-gradient-to-t from-amber-500 to-orange-400 shadow-xs'
                          : isSem1
                            ? 'bg-gradient-to-t from-sky-600 to-indigo-500 group-hover:from-sky-500 group-hover:to-indigo-400'
                            : 'bg-gradient-to-t from-teal-600 to-emerald-500 group-hover:from-teal-500 group-hover:to-emerald-400'
                    }`}
                  />
                  <span
                    className={`text-[11px] font-semibold mt-2 ${
                      isSelected ? 'text-amber-700' : 'text-slate-600'
                    }`}
                  >
                    {m.label}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500 mt-4 pt-3 border-t border-slate-100">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 inline-block" />
                Semester 1 (Jan–Jun)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                Semester 2 (Jul–Des)
              </span>
            </div>
            <span className="font-mono tabular-nums text-teal-800 font-semibold">{rkasItems.length} Pos RKAS Aktif</span>
          </div>
        </div>

        {/* Realisasi per Sumber Dana */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 flex flex-col justify-between shadow-xs">
          <div>
            <h2 className="text-base font-bold text-slate-900">Realisasi Per Sumber Dana</h2>

            <div className="space-y-4 mt-5">
              {sumberDanaList.map((sd) => {
                const spent = filteredTrx
                  .filter((t) => t.jenisTransaksi === 'Belanja' && t.sumberDana === sd.nama)
                  .reduce((acc, t) => acc + t.totalBruto, 0);
                const pct =
                  sd.paguAnggaran > 0 ? Math.min(100, Math.round((spent / sd.paguAnggaran) * 100)) : 0;
                const style = SUMBER_COLOR_MAP[sd.nama] ?? SUMBER_COLOR_MAP.Lainnya;
                return (
                  <div key={sd.id} className={`space-y-1.5 p-2.5 rounded-lg ${style.soft}/60`}>
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-bold ${style.accent}`}>
                        {sd.nama}
                        {sd.labelCustom ? ` (${sd.labelCustom})` : ''}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-slate-700">{pct}%</span>
                    </div>
                    <div className="h-2.5 bg-white rounded-full overflow-hidden border border-slate-200/70">
                      <div className={`h-full ${style.bar} rounded-full`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600">
                      <span>Terpakai: {formatRupiah(spent)}</span>
                      <span>Pagu: {formatRupiah(sd.paguAnggaran)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('rkas')}
            className="mt-5 w-full py-2 text-xs font-bold text-white bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 rounded-lg transition-all shadow-xs"
          >
            Lihat Perbandingan Detail RKAS
          </button>
        </div>
      </div>

      {/* Recent Transactions Ready to Print */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">Transaksi Belanja &amp; SPJ Terbaru</h2>
          <button
            type="button"
            onClick={() => onNavigate('bku')}
            className="text-xs font-bold text-teal-700 hover:text-teal-900"
          >
            Lihat Semua BKU →
          </button>
        </div>

        {recentBelanja.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            Belum ada transaksi belanja pada periode yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs font-bold text-slate-600">
                  <th className="py-2.5 px-3">Tanggal · No. BPU</th>
                  <th className="py-2.5 pr-4">Uraian &amp; Jumlah Item</th>
                  <th className="py-2.5 pr-4">Sumber Dana</th>
                  <th className="py-2.5 pr-4 text-right">Nilai Bruto</th>
                  <th className="py-2.5 pr-4">Status Pajak</th>
                  <th className="py-2.5 px-3 text-right">Cetak SPJ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentBelanja.map((t) => {
                  const sumberStyle = SUMBER_COLOR_MAP[t.sumberDana] ?? SUMBER_COLOR_MAP.Lainnya;
                  return (
                    <tr key={t.id} className="hover:bg-teal-50/30 transition-colors">
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-mono text-xs text-slate-500 tabular-nums">{t.tanggal}</div>
                        <div className="font-mono text-xs font-semibold text-slate-900">{t.noBpu || '-'}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-slate-900 line-clamp-1">{t.uraian}</div>
                        <div className="text-xs text-slate-500">
                          {t.penerima} · {t.items.length > 0 ? `${t.items.length} item barang` : 'Non-barang'}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-xs whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-md font-bold ${sumberStyle.badge}`}>
                          {t.sumberDana}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        {formatRupiah(t.totalBruto)}
                      </td>
                      <td className="py-3 pr-4 text-xs whitespace-nowrap">
                        {t.pajak.kenaPajak ? (
                          <span className="text-rose-700 font-semibold">
                            {t.pajak.jenisPajak} · {formatRupiah(t.pajak.totalPajak)}
                          </span>
                        ) : (
                          <span className="text-slate-400">Tanpa Pajak</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenPrintTransaction(t.id)}
                          title="Cetak SPJ"
                          aria-label="Cetak SPJ"
                          className="inline-flex items-center justify-center p-2 text-teal-700 bg-teal-50 hover:bg-teal-600 hover:text-white rounded-lg transition-colors"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
