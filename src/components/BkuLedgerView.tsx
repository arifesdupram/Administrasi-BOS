import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  FileSpreadsheet,
  Lock,
  Plus,
  Printer,
  Search,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  BkuTransaction,
  JenisTransaksi,
  RkasItem,
  SumberDanaConfig,
  SumberDanaType,
} from '../types/bos';
import { BULAN_NAMES, computeCashBankBalances, formatRupiah } from '../utils/formatters';
import {
  downloadBkuTemplateExcel,
  exportBkuToExcel,
  parseBkuExcelFile,
} from '../utils/excelHelper';

interface BkuLedgerViewProps {
  tahunAktif: number;
  alamatSekolah: string;
  sumberDanaList: SumberDanaConfig[];
  transactions: BkuTransaction[];
  rkasItems: RkasItem[];
  lockedMonths: number[];
  filterSemester: 'all' | 1 | 2;
  filterMonth: 'all' | number;
  onChangeSemester: (sem: 'all' | 1 | 2) => void;
  onChangeMonth: (month: 'all' | number) => void;
  onToggleLockMonths: (months: number[], lock: boolean) => void;
  onAddTransaction: () => void;
  onEditTransaction: (trx: BkuTransaction) => void;
  onDeleteTransaction: (id: string) => void;
  onImportTransactions: (imported: BkuTransaction[], replaceMode: boolean) => void;
  onQuickUpdateTransaction?: (trx: BkuTransaction) => void;
  onPrintTransaction: (trxId: string) => void;
}

export const BkuLedgerView: React.FC<BkuLedgerViewProps> = ({
  tahunAktif,
  alamatSekolah,
  sumberDanaList,
  transactions,
  rkasItems,
  lockedMonths,
  filterSemester,
  filterMonth,
  onChangeSemester,
  onChangeMonth,
  onToggleLockMonths,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onImportTransactions,
  onQuickUpdateTransaction,
  onPrintTransaction,
}) => {
  const [search, setSearch] = useState('');
  const [filterSumber, setFilterSumber] = useState<'all' | SumberDanaType>('all');
  const [filterJenis, setFilterJenis] = useState<'all' | JenisTransaksi>('all');
  const [showLockPanel, setShowLockPanel] = useState(false);
  const [editingNtpnId, setEditingNtpnId] = useState<string | null>(null);
  const [ntpnDraft, setNtpnDraft] = useState('');
  const [importStatus, setImportStatus] = useState<{
    message: string;
    warnings: string[];
  } | null>(null);
  const [replaceOnImport, setReplaceOnImport] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = transactions
    .filter((t) => {
      if (filterSemester !== 'all' && t.semester !== filterSemester) return false;
      if (filterMonth !== 'all' && t.bulan !== filterMonth) return false;
      if (filterSumber !== 'all' && t.sumberDana !== filterSumber) return false;
      if (filterJenis !== 'all' && t.jenisTransaksi !== filterJenis) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchText = `${t.uraian} ${t.noBpu} ${t.penerima} ${t.kodeKegiatan} ${t.items
          .map((i) => i.namaBarang)
          .join(' ')}`.toLowerCase();
        if (!matchText.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));

  const periodLabel =
    filterMonth !== 'all'
      ? `Bulan ${BULAN_NAMES[filterMonth - 1]}`
      : filterSemester !== 'all'
        ? `Semester ${filterSemester}`
        : 'Satu Tahun Penuh';

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const result = await parseBkuExcelFile(
        file,
        tahunAktif,
        alamatSekolah,
        replaceOnImport ? [] : transactions
      );
      const lockedSet = new Set(lockedMonths);
      const allowedTransactions = result.transactions.filter((t) => !lockedSet.has(t.bulan));
      const skippedLocked = result.transactions.length - allowedTransactions.length;
      const combinedWarnings =
        skippedLocked > 0
          ? [
              `${skippedLocked} transaksi pada bulan yang sudah dikunci (Tutup Buku) dilewati otomatis.`,
              ...result.warnings,
            ]
          : result.warnings;

      if (allowedTransactions.length > 0) {
        onImportTransactions(allowedTransactions, replaceOnImport);
        setImportStatus({
          message: `Berhasil membaca ${result.rawRowCount} baris Excel dan menyimpan ${allowedTransactions.length} transaksi SPJ.`,
          warnings: combinedWarnings,
        });
      } else {
        setImportStatus({
          message:
            skippedLocked > 0
              ? 'Semua transaksi pada file berada di bulan yang sudah dikunci (Tutup Buku).'
              : 'Tidak ditemukan transaksi valid dalam file Excel.',
          warnings: combinedWarnings,
        });
      }
    } catch (err) {
      setImportStatus({
        message: err instanceof Error ? err.message : 'Gagal membaca file Excel.',
        warnings: [],
      });
    }
    e.target.value = '';
  };

  const balances = computeCashBankBalances(
    transactions,
    sumberDanaList,
    filterSemester,
    filterMonth
  );

  const totalMasuk = filtered
    .filter((t) => t.jenisTransaksi === 'Penerimaan')
    .reduce((acc, t) => acc + t.totalBruto, 0);
  const totalKeluar = filtered
    .filter((t) => t.jenisTransaksi === 'Belanja')
    .reduce((acc, t) => acc + t.totalBruto, 0);
  const totalPajak = filtered
    .filter((t) => t.jenisTransaksi === 'Belanja')
    .reduce((acc, t) => acc + t.pajak.totalPajak, 0);

  return (
    <div className="space-y-5">
      {/* Excel Import & Action Bar */}
      <div className="bg-white rounded-xl border border-teal-200/70 border-t-4 border-t-teal-600 p-5 shadow-xs">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-lg font-bold text-slate-900">
              Buku Kas Umum (BKU) &amp; Impor Excel
            </h2>
            <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200/80">
              {periodLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-emerald-50/80 border border-emerald-200/80">
              <button
                type="button"
                onClick={() => downloadBkuTemplateExcel(tahunAktif)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-emerald-50 border border-emerald-200/60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-teal-700" />
                Template BKU
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Import Excel
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleExcelUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => exportBkuToExcel(filtered, rkasItems, tahunAktif, periodLabel)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-white hover:bg-teal-50 border border-teal-200/70 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                Export Excel
              </button>
            </div>

            <button
              type="button"
              onClick={onAddTransaction}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 rounded-xl shadow-xs transition-all whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Tambah Transaksi
            </button>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={replaceOnImport}
              onChange={(e) => setReplaceOnImport(e.target.checked)}
              className="rounded border-slate-300 text-teal-700"
            />
            Timpa data BKU lama saat impor Excel
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {filterMonth !== 'all' && (
              <button
                type="button"
                onClick={() =>
                  onToggleLockMonths([filterMonth], !lockedMonths.includes(filterMonth))
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                  lockedMonths.includes(filterMonth)
                    ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {lockedMonths.includes(filterMonth) ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    Buka Kunci {BULAN_NAMES[filterMonth - 1]}
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5 text-slate-500" />
                    Kunci {BULAN_NAMES[filterMonth - 1]}
                  </>
                )}
              </button>
            )}

            {filterMonth === 'all' && filterSemester !== 'all' && (() => {
              const semMonths = filterSemester === 1 ? [1, 2, 3, 4, 5, 6] : [7, 8, 9, 10, 11, 12];
              const allLocked = semMonths.every((m) => lockedMonths.includes(m));
              return (
                <button
                  type="button"
                  onClick={() => onToggleLockMonths(semMonths, !allLocked)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    allLocked
                      ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {allLocked ? (
                    <>
                      <Unlock className="w-3.5 h-3.5" />
                      Buka Kunci Semester {filterSemester}
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-slate-500" />
                      Kunci Semester {filterSemester}
                    </>
                  )}
                </button>
              );
            })()}

            <button
              type="button"
              onClick={() => setShowLockPanel((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                showLockPanel || lockedMonths.length > 0
                  ? 'bg-slate-800 border-slate-800 text-white'
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              Tutup Buku ({lockedMonths.length}/12)
            </button>
          </div>
        </div>

        {showLockPanel && (
          <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                Kunci Periode Bulan / Semester (TA {tahunAktif})
              </span>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => onToggleLockMonths([1, 2, 3, 4, 5, 6], true)}
                  className="px-2.5 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded-md font-semibold text-slate-700"
                >
                  Kunci Sem 1
                </button>
                <button
                  type="button"
                  onClick={() => onToggleLockMonths([7, 8, 9, 10, 11, 12], true)}
                  className="px-2.5 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded-md font-semibold text-slate-700"
                >
                  Kunci Sem 2
                </button>
                {lockedMonths.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onToggleLockMonths([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], false)}
                    className="px-2.5 py-1 bg-white border border-rose-200 hover:bg-rose-50 rounded-md font-semibold text-rose-700"
                  >
                    Buka Semua
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {BULAN_NAMES.map((name, idx) => {
                const m = idx + 1;
                const locked = lockedMonths.includes(m);
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => onToggleLockMonths([m], !locked)}
                    className={`flex items-center justify-between gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                      locked
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span className="truncate">{name}</span>
                    {locked ? (
                      <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {importStatus && (
          <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            <div className="flex items-center justify-between font-semibold">
              <span>{importStatus.message}</span>
              <button
                type="button"
                onClick={() => setImportStatus(null)}
                className="text-emerald-700 hover:underline"
              >
                Tutup
              </button>
            </div>
            {importStatus.warnings.length > 0 && (
              <ul className="mt-2 list-disc list-inside text-amber-800 space-y-0.5">
                {importStatus.warnings.slice(0, 5).map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Filters: Semester, Bulan, Sumber Dana, Jenis, Search */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Semester Filter */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => {
                onChangeSemester('all');
                onChangeMonth('all');
              }}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
                filterSemester === 'all' && filterMonth === 'all'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua Semester
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeSemester(1);
                onChangeMonth('all');
              }}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
                filterSemester === 1 && filterMonth === 'all'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semester 1 (Jan–Jun)
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeSemester(2);
                onChangeMonth('all');
              }}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
                filterSemester === 2 && filterMonth === 'all'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semester 2 (Jul–Des)
            </button>
          </div>

          {/* Dropdowns & Search */}
          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
            <select
              value={filterMonth}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'all') {
                  onChangeMonth('all');
                } else {
                  const m = Number(v);
                  onChangeMonth(m);
                  onChangeSemester(m <= 6 ? 1 : 2);
                }
              }}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Bulan</option>
              {BULAN_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>

            <select
              value={filterSumber}
              onChange={(e) => setFilterSumber(e.target.value as 'all' | SumberDanaType)}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Sumber Dana</option>
              <option value="Reguler">BOS Reguler</option>
              <option value="Kinerja">BOS Kinerja</option>
              <option value="SiLPA Kinerja">SiLPA Kinerja</option>
              <option value="Lainnya">Lainnya</option>
            </select>

            <select
              value={filterJenis}
              onChange={(e) => setFilterJenis(e.target.value as 'all' | JenisTransaksi)}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Jenis</option>
              <option value="Belanja">Belanja / Pengeluaran</option>
              <option value="Penerimaan">Penerimaan Dana</option>
              <option value="Tarik Tunai">Tarik Tunai (Tanpa BPU)</option>
              <option value="Setor Tunai">Setor Tunai (Tanpa BPU)</option>
            </select>

            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari No. BPU, uraian, barang..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Saldo Bank, Kas Tunai & Total Saldo */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-white to-sky-50/80 rounded-xl border border-sky-200/80 border-t-4 border-t-sky-500 px-4 py-3.5 flex items-center justify-between shadow-xs">
          <div>
            <div className="text-xs font-bold text-sky-800">Saldo Bank</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
              {formatRupiah(balances.saldoBankAkhir)}
            </div>
          </div>
          <span className="text-[11px] font-semibold text-sky-700 bg-sky-100/80 px-2 py-0.5 rounded-md">
            {periodLabel}
          </span>
        </div>

        <div className="bg-gradient-to-br from-white to-amber-50/80 rounded-xl border border-amber-200/80 border-t-4 border-t-amber-500 px-4 py-3.5 flex items-center justify-between shadow-xs">
          <div>
            <div className="text-xs font-bold text-amber-800">Dana Tunai (Kas)</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-amber-900 mt-0.5">
              {formatRupiah(balances.saldoTunaiAkhir)}
            </div>
          </div>
          <span className="text-[11px] font-semibold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md">
            {periodLabel}
          </span>
        </div>

        <div className="bg-gradient-to-br from-white to-emerald-50/80 rounded-xl border border-emerald-200/80 border-t-4 border-t-emerald-500 px-4 py-3.5 flex items-center justify-between shadow-xs">
          <div>
            <div className="text-xs font-bold text-emerald-800">Total Sisa Saldo</div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-emerald-800 mt-0.5">
              {formatRupiah(balances.saldoTotalAkhir)}
            </div>
          </div>
          <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-md">
            Bank + Tunai
          </span>
        </div>
      </div>

      {/* BKU Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gradient-to-r from-slate-50 via-teal-50/50 to-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
              <tr>
                <th className="py-3 px-4 text-left">Tanggal</th>
                <th className="py-3 px-4 text-left">No. BPU / Bukti</th>
                <th className="py-3 px-4 text-left">Jenis · Sumber Dana</th>
                <th className="py-3 px-4 text-left">Uraian & Rincian</th>
                <th className="py-3 px-4 text-right">Bruto</th>
                <th className="py-3 px-4 text-right">Pajak &amp; NTPN</th>
                <th className="py-3 px-4 text-right">Netto</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <p className="text-sm font-medium text-slate-700">
                      Tidak ada transaksi BKU pada filter periode ini.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
                  const isNoBpuType = t.jenisTransaksi === 'Tarik Tunai' || t.jenisTransaksi === 'Setor Tunai';
                  const isRowLocked = lockedMonths.includes(t.bulan);
                  const isEditingThisNtpn = editingNtpnId === t.id;

                  return (
                    <tr key={t.id} className="hover:bg-teal-50/30 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap align-top">
                        <div className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
                          {t.tanggal}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1">
                          <span>
                            {BULAN_NAMES[(t.bulan || 1) - 1]} · Sem {t.semester}
                          </span>
                          {isRowLocked && (
                            <span
                              title="Periode bulan ini sudah dikunci (Tutup Buku)"
                              className="inline-flex items-center gap-0.5 text-amber-700 font-semibold"
                            >
                              <Lock className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap align-top">
                        {isNoBpuType || t.jenisTransaksi === 'Penerimaan' ? (
                          <span className="text-xs font-mono text-slate-400">-</span>
                        ) : (
                          <div>
                            <div className="font-mono text-xs font-semibold text-slate-900">
                              {t.noBpu || t.noBuktiLain || '-'}
                            </div>
                            {t.kodeKegiatan && t.kodeKegiatan !== '-' && (
                              <div className="text-[11px] font-mono text-teal-700">{t.kodeKegiatan}</div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap align-top">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            t.jenisTransaksi === 'Penerimaan'
                              ? 'bg-emerald-100 text-emerald-800'
                              : t.jenisTransaksi === 'Belanja'
                                ? 'bg-indigo-50 text-indigo-800'
                                : t.jenisTransaksi === 'Tarik Tunai'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {t.jenisTransaksi}
                        </span>
                        <div className="text-[11px] text-slate-600 mt-1">
                          {t.sumberDana === 'Lainnya' && t.sumberDanaCustom ? t.sumberDanaCustom : t.sumberDana}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top max-w-xs">
                        <div className="font-semibold text-slate-900 text-xs sm:text-sm leading-snug">
                          {t.uraian}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {t.jenisTransaksi === 'Tarik Tunai' && 'Bank (-) · Tunai (+)'}
                          {t.jenisTransaksi === 'Setor Tunai' && 'Tunai (-) · Bank (+)'}
                          {t.jenisTransaksi === 'Penerimaan' && 'Saldo Bank (+)'}
                          {t.jenisTransaksi === 'Belanja' && (
                            <>
                              {t.penerima} · {t.metodeBayar}
                              {t.items.length > 0 && ` · ${t.items.length} item barang`}
                              {t.peserta.length > 0 && ` · ${t.peserta.length} peserta`}
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap align-top">
                        {formatRupiah(t.totalBruto)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap align-top">
                        {t.pajak.kenaPajak && t.pajak.totalPajak > 0 ? (
                          <div className="space-y-1 flex flex-col items-end">
                            <div className="font-mono tabular-nums text-xs font-bold text-rose-700">
                              {formatRupiah(t.pajak.totalPajak)}
                            </div>
                            <div className="text-[10px] text-slate-500">{t.pajak.jenisPajak}</div>
                            {onQuickUpdateTransaction && !isRowLocked && (
                              <>
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onQuickUpdateTransaction({
                                        ...t,
                                        pajak: { ...t.pajak, sudahDisetor: !t.pajak.sudahDisetor },
                                      })
                                    }
                                    title="Klik untuk ubah status setor pajak"
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                                      t.pajak.sudahDisetor
                                        ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                        : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                                    }`}
                                  >
                                    {t.pajak.sudahDisetor ? 'Sudah Setor' : 'Belum Setor'}
                                  </button>
                                  {!isEditingThisNtpn && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingNtpnId(t.id);
                                        setNtpnDraft(t.pajak.ntpn || '');
                                      }}
                                      className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 hover:bg-teal-100 text-slate-700 hover:text-teal-900"
                                      title="Isi atau ubah NTPN langsung"
                                    >
                                      {t.pajak.ntpn ? `NTPN: ${t.pajak.ntpn}` : '+ NTPN'}
                                    </button>
                                  )}
                                </div>
                                {isEditingThisNtpn && (
                                  <div className="flex items-center gap-1 mt-0.5">
                                    <input
                                      type="text"
                                      value={ntpnDraft}
                                      onChange={(e) => setNtpnDraft(e.target.value)}
                                      placeholder="No. NTPN"
                                      className="w-28 px-1.5 py-0.5 text-[10px] font-mono border border-teal-400 rounded bg-white focus:outline-none"
                                      autoFocus
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onQuickUpdateTransaction({
                                          ...t,
                                          pajak: {
                                            ...t.pajak,
                                            ntpn: ntpnDraft.trim(),
                                            sudahDisetor: ntpnDraft.trim() ? true : t.pajak.sudahDisetor,
                                          },
                                        });
                                        setEditingNtpnId(null);
                                      }}
                                      className="p-0.5 text-emerald-700 hover:bg-emerald-100 rounded"
                                      title="Simpan NTPN"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingNtpnId(null)}
                                      className="p-0.5 text-slate-400 hover:bg-slate-100 rounded"
                                      title="Batal"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                            {(!onQuickUpdateTransaction || isRowLocked) && (
                              <span className="text-[10px] font-mono text-slate-500">
                                {t.pajak.sudahDisetor
                                  ? t.pajak.ntpn
                                    ? `Setor (${t.pajak.ntpn})`
                                    : 'Sudah Setor'
                                  : 'Belum Setor'}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Non-Pajak</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap align-top">
                        {formatRupiah(t.totalNetto)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap align-top">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {t.jenisTransaksi === 'Belanja' && (
                            <button
                              type="button"
                              onClick={() => onPrintTransaction(t.id)}
                              title={`Cetak SPJ (${t.noBpu || 'Transaksi'})`}
                              className="p-1.5 text-teal-700 hover:text-teal-900 hover:bg-teal-50 rounded-lg transition-colors"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isRowLocked}
                            onClick={() => onEditTransaction(t)}
                            title={
                              isRowLocked
                                ? 'Periode bulan ini sudah dikunci (Tutup Buku)'
                                : 'Edit transaksi'
                            }
                            className={`p-1.5 rounded-lg ${
                              isRowLocked
                                ? 'text-slate-300 cursor-not-allowed'
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                            }`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isRowLocked}
                            onClick={() => onDeleteTransaction(t.id)}
                            title={
                              isRowLocked
                                ? 'Periode bulan ini sudah dikunci (Tutup Buku)'
                                : 'Hapus transaksi'
                            }
                            className={`p-1.5 rounded-lg ${
                              isRowLocked
                                ? 'text-slate-300 cursor-not-allowed'
                                : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                            }`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filtered.length > 0 && (
              <tfoot className="bg-slate-50 border-t border-slate-200 text-xs font-bold text-slate-800">
                <tr>
                  <td colSpan={4} className="py-3 px-4">
                    Ringkasan {filtered.length} Transaksi ({periodLabel}) · Penerimaan:{' '}
                    <span className="font-mono tabular-nums text-emerald-700">{formatRupiah(totalMasuk)}</span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {formatRupiah(totalKeluar)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-rose-700">
                    {formatRupiah(totalPajak)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {formatRupiah(totalKeluar - totalPajak)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
