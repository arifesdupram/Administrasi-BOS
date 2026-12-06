import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  FileText,
  Printer,
  Search,
  SlidersHorizontal,
  Store,
  Users,
  Wand2,
} from 'lucide-react';
import {
  BkuTransaction,
  FiscalYearData,
  LAMPIRAN_OPTIONS,
  LampiranKey,
  PesertaItem,
  SpjDetails,
} from '../types/bos';
import {
  BULAN_NAMES,
  computeCashBankBalances,
  createEmptyLampiran,
  formatAngka,
  formatRupiah,
  formatTanggalIndonesia,
  generateNextBpuNumber,
  generateNextSpjNumbers,
  generateOfflineLaporanNarasi,
  getMonthAndSemester,
  isHonorRecipient,
  LampiranPresetKey,
} from '../utils/formatters';
import { KopSuratPrint } from './print/KopSuratPrint';
import { SpjDocumentSheets } from './print/SpjDocumentSheets';

export type PrintStudioMode = 'spj' | 'all_spj' | 'rekap' | 'rekap_pajak_daerah';

interface PrintStudioViewProps {
  yearData: FiscalYearData;
  selectedTransactionId: string | null;
  filterSemester: 'all' | 1 | 2;
  filterMonth: 'all' | number;
  initialMode?: PrintStudioMode;
  onSelectTransactionId: (id: string) => void;
  onUpdateTransaction: (trx: BkuTransaction) => void;
  onUpdateTransactionsBatch?: (updatedList: BkuTransaction[]) => void;
  onChangeSemester: (sem: 'all' | 1 | 2) => void;
  onChangeMonth: (month: 'all' | number) => void;
}

type ToolDrawer = 'peserta' | 'ai' | 'editor' | null;

const PRESET_LIST: { id: LampiranPresetKey; label: string }[] = [
  { id: 'kwitansi_only', label: 'Kwitansi Saja' },
  { id: 'bhp', label: 'Lampiran BHP' },
  { id: 'konsumsi', label: 'Lampiran Konsumsi' },
  { id: 'narasumber', label: 'Lampiran Narasumber' },
];

export const PrintStudioView: React.FC<PrintStudioViewProps> = ({
  yearData,
  selectedTransactionId,
  filterSemester,
  filterMonth,
  initialMode = 'spj',
  onSelectTransactionId,
  onUpdateTransaction,
  onUpdateTransactionsBatch,
  onChangeSemester,
  onChangeMonth,
}) => {
  const { schoolProfile, transactions, tahun } = yearData;
  const masterPegawai = yearData.masterPegawai ?? [];
  const masterRekanan = yearData.masterRekanan ?? [];

  const allBelanjaSorted = [...transactions]
    .filter((t) => t.jenisTransaksi === 'Belanja')
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));

  // Filter controls for Single-BPU Print Mode (helps when BKU has many entries)
  const [singleSearch, setSingleSearch] = useState('');
  const [singleMonthFilter, setSingleMonthFilter] = useState<'all' | number>('all');

  const filteredSingleBelanja = allBelanjaSorted.filter((t) => {
    if (singleMonthFilter !== 'all' && t.bulan !== singleMonthFilter) return false;
    if (singleSearch.trim()) {
      const q = singleSearch.toLowerCase();
      const haystack = `${t.noBpu} ${t.uraian} ${t.penerima} ${t.kodeKegiatan}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const activeTrx =
    filteredSingleBelanja.find((t) => t.id === selectedTransactionId) ??
    filteredSingleBelanja[0] ??
    null;

  // Bulk "Print All SPJ" state
  const [bulkSearch, setBulkSearch] = useState('');
  const [bulkPreset, setBulkPreset] = useState<'individual' | LampiranPresetKey>('individual');
  const [bulkPreviewId, setBulkPreviewId] = useState<'all' | string>('all');
  const [bulkSavedNotice, setBulkSavedNotice] = useState('');

  const bulkBelanja = allBelanjaSorted.filter((t) => {
    if (filterMonth !== 'all' && t.bulan !== filterMonth) return false;
    if (filterMonth === 'all' && filterSemester !== 'all' && t.semester !== filterSemester)
      return false;
    if (bulkSearch.trim()) {
      const q = bulkSearch.toLowerCase();
      const haystack = `${t.noBpu} ${t.uraian} ${t.penerima} ${t.kodeKegiatan}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const [printMode, setPrintMode] = useState<PrintStudioMode>(initialMode);
  const [activeTool, setActiveTool] = useState<ToolDrawer>(null);
  const [drawerPickTarget, setDrawerPickTarget] = useState<'hadir' | 'honor'>('hadir');
  const [previewFocus, setPreviewFocus] = useState<'all' | LampiranKey>('all');
  const [showDocChecklist, setShowDocChecklist] = useState(false);
  const [forceShowTaxOnKwitansi, setForceShowTaxOnKwitansi] = useState(false);
  const [laporanNotice, setLaporanNotice] = useState('');
  const [aiCatatan, setAiCatatan] = useState('');

  useEffect(() => {
    setPrintMode(initialMode);
  }, [initialMode]);

  const activeAttachmentsList = activeTrx
    ? LAMPIRAN_OPTIONS.filter((opt) => activeTrx.selectedLampiran[opt.key])
    : [];

  useEffect(() => {
    if (previewFocus !== 'all' && activeTrx && !activeTrx.selectedLampiran[previewFocus]) {
      setPreviewFocus('all');
    }
  }, [activeTrx, previewFocus]);

  useEffect(() => {
    if (bulkPreviewId !== 'all' && !bulkBelanja.some((t) => t.id === bulkPreviewId)) {
      setBulkPreviewId('all');
    }
  }, [bulkBelanja, bulkPreviewId]);

  const matchesPreset = (preset: LampiranPresetKey): boolean => {
    if (!activeTrx) return false;
    const expected = createEmptyLampiran(preset);
    return (Object.keys(expected) as LampiranKey[]).every(
      (k) => Boolean(activeTrx.selectedLampiran[k]) === expected[k]
    );
  };

  const handleToggleLampiran = (key: LampiranKey, checked: boolean) => {
    if (!activeTrx) return;
    onUpdateTransaction({
      ...activeTrx,
      selectedLampiran: {
        ...activeTrx.selectedLampiran,
        [key]: checked,
      },
    });
  };

  const handleApplyPreset = (preset: LampiranPresetKey) => {
    if (!activeTrx) return;
    onUpdateTransaction({
      ...activeTrx,
      selectedLampiran: createEmptyLampiran(preset),
    });
    setPreviewFocus('all');
  };

  const handleUpdateSpjDetails = (patch: Partial<SpjDetails>) => {
    if (!activeTrx) return;
    onUpdateTransaction({
      ...activeTrx,
      spjDetails: {
        ...activeTrx.spjDetails,
        ...patch,
      },
    });
  };

  const handleAutoNumberCurrentTrx = () => {
    if (!activeTrx) return;
    const otherTrx = transactions.filter((t) => t.id !== activeTrx.id);
    const trxYear = Number(activeTrx.tanggal.slice(0, 4)) || tahun;
    const nextNums = generateNextSpjNumbers(otherTrx, trxYear);
    const nextBpu = activeTrx.noBpu.trim()
      ? activeTrx.noBpu
      : generateNextBpuNumber(otherTrx, trxYear);
    onUpdateTransaction({
      ...activeTrx,
      noBpu: nextBpu,
      spjDetails: {
        ...activeTrx.spjDetails,
        ...nextNums,
      },
    });
  };

  const handleGenerateAutoLaporan = () => {
    if (!activeTrx) return;
    const generated = generateOfflineLaporanNarasi({
      trx: activeTrx,
      schoolProfile,
      tahun,
      rkasItems: yearData.rkasItems,
      catatanTambahan: aiCatatan,
    });
    onUpdateTransaction({
      ...activeTrx,
      selectedLampiran: {
        ...activeTrx.selectedLampiran,
        laporan: true,
      },
      spjDetails: {
        ...activeTrx.spjDetails,
        ...generated,
      },
    });
    setPreviewFocus('laporan');
    setLaporanNotice('Narasi laporan kegiatan berhasil disusun otomatis (offline).');
    setTimeout(() => setLaporanNotice(''), 3000);
  };

  const handlePrintNow = () => {
    window.print();
  };

  const toggleTool = (tool: Exclude<ToolDrawer, null>) => {
    setActiveTool((prev) => (prev === tool ? null : tool));
  };

  const balances = computeCashBankBalances(
    transactions,
    yearData.sumberDanaList,
    filterSemester,
    filterMonth
  );

  // Filtered BKU for Rekap Print Mode
  const rekapTrx = transactions
    .filter((t) => {
      if (filterSemester !== 'all' && t.semester !== filterSemester) return false;
      if (filterMonth !== 'all' && t.bulan !== filterMonth) return false;
      return true;
    })
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));

  const rekapPeriodTitle =
    filterMonth !== 'all'
      ? `BULAN ${BULAN_NAMES[filterMonth - 1].toUpperCase()} TAHUN ANGGARAN ${tahun}`
      : filterSemester !== 'all'
        ? `SEMESTER ${filterSemester} (${filterSemester === 1 ? 'JANUARI – JUNI' : 'JULI – DESEMBER'}) TAHUN ANGGARAN ${tahun}`
        : `TAHUN ANGGARAN ${tahun}`;

  const rekapRows = rekapTrx.map((t) => {
    const masuk = t.jenisTransaksi === 'Penerimaan' ? t.totalBruto : 0;
    const keluar = t.jenisTransaksi === 'Belanja' ? t.totalBruto : 0;
    const move = balances.runningById[t.id];
    return {
      ...t,
      masuk,
      keluar,
      saldo: move ? move.saldoTotal : balances.saldoTotalAkhir,
    };
  });

  // Rekapan Otomatis Khusus Pajak Daerah
  const pajakDaerahRows = rekapTrx.filter(
    (t) => t.jenisTransaksi === 'Belanja' && t.pajak.kenaPajak && (t.pajak.pajakDaerah || 0) > 0
  );
  const totalPajakDaerah = pajakDaerahRows.reduce((acc, t) => acc + (t.pajak.pajakDaerah || 0), 0);
  const totalPajakDaerahSetor = pajakDaerahRows
    .filter((t) => t.pajak.sudahDisetor)
    .reduce((acc, t) => acc + (t.pajak.pajakDaerah || 0), 0);
  const totalPajakDaerahBelum = totalPajakDaerah - totalPajakDaerahSetor;

  const bulkOverrideMap =
    bulkPreset === 'individual' ? undefined : createEmptyLampiran(bulkPreset);

  const totalBulkSheets = bulkBelanja.reduce((acc, trx) => {
    const map = bulkOverrideMap ?? trx.selectedLampiran;
    return acc + Object.values(map).filter(Boolean).length;
  }, 0);

  const sumberDanaLabel = activeTrx
    ? activeTrx.sumberDana === 'Lainnya' && activeTrx.sumberDanaCustom
      ? activeTrx.sumberDanaCustom
      : `BOS ${activeTrx.sumberDana}`
    : '';

  const isPrintDisabled =
    (printMode === 'spj' && (!activeTrx || activeAttachmentsList.length === 0)) ||
    (printMode === 'all_spj' && (bulkBelanja.length === 0 || totalBulkSheets === 0));

  return (
    <div className="space-y-4">
      {/* CONTROL TOOLBAR (Hidden on Print) */}
      <div className="no-print bg-white rounded-xl border border-teal-200/70 border-t-4 border-t-violet-600 p-4 space-y-3.5 shadow-xs">
        {/* Top Mode Switch & Print Action */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setPrintMode('spj')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
                printMode === 'spj'
                  ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Cetak Per No. BPU
            </button>
            <button
              type="button"
              onClick={() => setPrintMode('all_spj')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
                printMode === 'all_spj'
                  ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Cetak Semua SPJ ({allBelanjaSorted.length})
            </button>
            <button
              type="button"
              onClick={() => setPrintMode('rekap')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
                printMode === 'rekap'
                  ? 'bg-gradient-to-r from-sky-600 to-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Cetak Rekap BKU
            </button>
            <button
              type="button"
              onClick={() => setPrintMode('rekap_pajak_daerah')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
                printMode === 'rekap_pajak_daerah'
                  ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekap Pajak Daerah ({pajakDaerahRows.length})
            </button>
          </div>

          <div className="flex items-center gap-3">
            {printMode === 'spj' && activeTrx && (
              <span className="text-xs text-slate-500 hidden lg:inline">
                Siap cetak <strong className="text-teal-800">{activeAttachmentsList.length}</strong> dokumen
              </span>
            )}
            {printMode === 'all_spj' && (
              <span className="text-xs text-slate-500 hidden lg:inline">
                <strong className="text-violet-800">{bulkBelanja.length}</strong> BPU ·{' '}
                <strong className="text-violet-800">{totalBulkSheets}</strong> lembar siap cetak
              </span>
            )}
            {printMode === 'rekap_pajak_daerah' && (
              <span className="text-xs text-slate-500 hidden lg:inline">
                Total Pajak Daerah:{' '}
                <strong className="font-mono tabular-nums text-amber-800">
                  {formatRupiah(totalPajakDaerah)}
                </strong>
              </span>
            )}
            <button
              type="button"
              onClick={handlePrintNow}
              disabled={isPrintDisabled}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-50 rounded-xl shadow-xs transition-all whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              Cetak / Simpan PDF
            </button>
          </div>
        </div>

        {/* PANEL MODE 1: CETAK PER NO. BPU */}
        {printMode === 'spj' &&
          (allBelanjaSorted.length > 0 ? (
            <div className="space-y-4 pt-4 border-t border-slate-100">
              {/* Step 1: Search & Filter + Transaction Selector + Quick Presets */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
                <div className="lg:col-span-6 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold text-slate-700">
                      1. Pilih Transaksi Belanja / No. BPU ({filteredSingleBelanja.length} data)
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="relative sm:col-span-7">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={singleSearch}
                        onChange={(e) => setSingleSearch(e.target.value)}
                        placeholder="Cari No. BPU atau uraian..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <select
                      value={singleMonthFilter}
                      onChange={(e) =>
                        setSingleMonthFilter(
                          e.target.value === 'all' ? 'all' : Number(e.target.value)
                        )
                      }
                      className="sm:col-span-5 px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="all">Semua Bulan</option>
                      {BULAN_NAMES.map((b, idx) => (
                        <option key={b} value={idx + 1}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  {activeTrx ? (
                    <select
                      value={activeTrx.id}
                      onChange={(e) => onSelectTransactionId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                    >
                      {filteredSingleBelanja.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.noBpu || 'Tanpa BPU'} · {formatTanggalIndonesia(t.tanggal)} — {t.uraian} (
                          {formatRupiah(t.totalBruto)})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="px-3 py-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg">
                      Tidak ada transaksi belanja yang cocok dengan pencarian Anda.
                    </div>
                  )}
                </div>

                <div className="lg:col-span-6">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    2. Paket Lampiran Cepat
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_LIST.map((p) => {
                      const active = matchesPreset(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={!activeTrx}
                          onClick={() => handleApplyPreset(p.id)}
                          className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-teal-700 border-teal-700 text-white'
                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {activeTrx && (
                <>
                  {/* Compact Transaction Summary Line + Tax Kwitansi Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-gradient-to-r from-slate-50 via-teal-50/40 to-sky-50/40 border border-slate-200 text-xs text-slate-600">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span>
                        No. BPU: <strong className="font-mono text-slate-900">{activeTrx.noBpu || '-'}</strong>
                      </span>
                      <span>
                        Penerima: <strong className="text-slate-900">{activeTrx.penerima}</strong>
                      </span>
                      <span>
                        Sumber: <strong className="text-teal-800">{sumberDanaLabel}</strong>
                      </span>
                      <span>
                        Bruto:{' '}
                        <strong className="font-mono tabular-nums text-slate-900">
                          {formatRupiah(activeTrx.totalBruto)}
                        </strong>
                      </span>
                      {activeTrx.pajak.kenaPajak && activeTrx.pajak.totalPajak > 0 && (
                        <span>
                          Pajak:{' '}
                          <strong className="font-mono tabular-nums text-rose-700">
                            {formatRupiah(activeTrx.pajak.totalPajak)}
                          </strong>
                        </span>
                      )}
                    </div>

                    {activeTrx.selectedLampiran.kwitansi && (
                      <label className="inline-flex items-center gap-1.5 font-semibold text-teal-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={forceShowTaxOnKwitansi}
                          onChange={(e) => setForceShowTaxOnKwitansi(e.target.checked)}
                          className="rounded border-slate-300 text-teal-600"
                        />
                        Tampilkan Potongan Pajak di Kwitansi
                      </label>
                    )}
                  </div>

                  {/* Step 3: Collapsible Modular Checkboxes */}
                  <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setShowDocChecklist((prev) => !prev)}
                        className="flex items-center gap-2 text-xs font-bold text-slate-700 hover:text-teal-800"
                      >
                        <CheckSquare className="w-4 h-4 text-teal-600 shrink-0" />
                        <span>
                          3. Dokumen Dicetak ({activeAttachmentsList.length}):
                        </span>
                        <span className="font-normal text-slate-500 truncate max-w-[260px] sm:max-w-md">
                          {activeAttachmentsList.length > 0
                            ? activeAttachmentsList.map((o) => o.label).join(', ')
                            : 'Belum dipilih'}
                        </span>
                        {showDocChecklist ? (
                          <ChevronUp className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        )}
                      </button>

                      <div className="flex items-center gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => setShowDocChecklist((prev) => !prev)}
                          className="font-semibold text-teal-700 hover:underline"
                        >
                          {showDocChecklist ? 'Tutup Daftar' : 'Ubah Pilihan'}
                        </button>
                        {showDocChecklist && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                const allOn = Object.fromEntries(
                                  LAMPIRAN_OPTIONS.map((o) => [o.key, true])
                                ) as Record<LampiranKey, boolean>;
                                onUpdateTransaction({ ...activeTrx, selectedLampiran: allOn });
                              }}
                              className="font-semibold text-emerald-700 hover:underline"
                            >
                              Pilih Semua
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApplyPreset('none')}
                              className="font-semibold text-slate-500 hover:underline"
                            >
                              Kosongkan
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {showDocChecklist && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2.5 pt-2.5 border-t border-slate-200/80">
                        {LAMPIRAN_OPTIONS.map((opt) => {
                          const checked = activeTrx.selectedLampiran[opt.key];
                          return (
                            <label
                              key={opt.key}
                              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-teal-50 border-teal-500 text-teal-950'
                                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => handleToggleLampiran(opt.key, e.target.checked)}
                                className="rounded border-slate-300 text-teal-700 shrink-0"
                              />
                              <span className="truncate">{opt.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Optional Tool Drawers */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500 mr-1">Alat Bantu:</span>
                    <button
                      type="button"
                      onClick={() => toggleTool('peserta')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                        activeTool === 'peserta'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      Pilih Daftar Hadir ({activeTrx.peserta.length})
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleTool('ai')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                        activeTool === 'ai'
                          ? 'bg-teal-600 border-teal-600 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Susun Laporan Otomatis
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleTool('editor')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                        activeTool === 'editor'
                          ? 'bg-slate-800 border-slate-800 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Edit Nomor &amp; Detail Surat
                    </button>
                  </div>

                  {/* Drawer 1: Daftar Hadir & Penerima Honor Picker */}
                  {activeTool === 'peserta' && (
                    <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-emerald-950">Masukkan ke:</span>
                          <div className="inline-flex rounded-lg bg-white border border-emerald-200 p-0.5 text-xs">
                            <button
                              type="button"
                              onClick={() => setDrawerPickTarget('hadir')}
                              className={`px-2.5 py-1 rounded-md font-semibold ${
                                drawerPickTarget === 'hadir'
                                  ? 'bg-slate-800 text-white'
                                  : 'text-slate-600'
                              }`}
                            >
                              Daftar Hadir (Tanpa Honor)
                            </button>
                            <button
                              type="button"
                              onClick={() => setDrawerPickTarget('honor')}
                              className={`px-2.5 py-1 rounded-md font-semibold ${
                                drawerPickTarget === 'honor'
                                  ? 'bg-teal-700 text-white'
                                  : 'text-slate-600'
                              }`}
                            >
                              Penerima Honor
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              const existingNames = new Set(
                                activeTrx.peserta.map((p) => p.nama.toLowerCase())
                              );
                              const isHonorPick = drawerPickTarget === 'honor';
                              const additions: PesertaItem[] = masterPegawai
                                .filter((m) => !existingNames.has(m.nama.toLowerCase()))
                                .map((m, idx) => ({
                                  id: `pes_p_${Date.now()}_${idx}`,
                                  nama: m.nama,
                                  jabatan: m.jabatan,
                                  nipGolongan: m.nipGolongan ?? '',
                                  instansi: m.instansi ?? schoolProfile.namaSekolah,
                                  terimaHonor: isHonorPick,
                                  tampilDiDaftarHadir: true,
                                  jumlahJamHari: 1,
                                  tarif: 0,
                                  bruto: 0,
                                  pph21: 0,
                                  netto: 0,
                                }));
                              onUpdateTransaction({
                                ...activeTrx,
                                peserta: [...activeTrx.peserta, ...additions],
                              });
                            }}
                            className="font-semibold text-emerald-800 hover:underline"
                          >
                            Masukkan Semua
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateTransaction({ ...activeTrx, peserta: [] })}
                            className="font-semibold text-rose-700 hover:underline"
                          >
                            Kosongkan
                          </button>
                        </div>
                      </div>

                      {masterPegawai.length === 0 ? (
                        <p className="text-xs text-slate-600">
                          Belum ada master nama tersimpan. Tambahkan di menu Profil Kop &amp; Tahun.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                          {masterPegawai.map((peg) => {
                            const matched = activeTrx.peserta.find(
                              (p) => p.nama.toLowerCase() === peg.nama.toLowerCase()
                            );
                            const isIncluded = Boolean(matched);
                            return (
                              <label
                                key={peg.id}
                                className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                                  isIncluded
                                    ? 'bg-white border-emerald-500'
                                    : 'bg-white/70 border-slate-200'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isIncluded}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      const added: PesertaItem = {
                                        id: `pes_p_${Date.now()}`,
                                        nama: peg.nama,
                                        jabatan: peg.jabatan,
                                        nipGolongan: peg.nipGolongan ?? '',
                                        instansi: peg.instansi ?? schoolProfile.namaSekolah,
                                        terimaHonor: drawerPickTarget === 'honor',
                                        tampilDiDaftarHadir: true,
                                        jumlahJamHari: 1,
                                        tarif: 0,
                                        bruto: 0,
                                        pph21: 0,
                                        netto: 0,
                                      };
                                      onUpdateTransaction({
                                        ...activeTrx,
                                        peserta: [...activeTrx.peserta, added],
                                      });
                                    } else {
                                      onUpdateTransaction({
                                        ...activeTrx,
                                        peserta: activeTrx.peserta.filter(
                                          (p) => p.nama.toLowerCase() !== peg.nama.toLowerCase()
                                        ),
                                      });
                                    }
                                  }}
                                  className="mt-0.5 rounded border-slate-300 text-emerald-600"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="font-semibold text-slate-900 truncate">{peg.nama}</div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {peg.jabatan}
                                    {matched
                                      ? isHonorRecipient(matched)
                                        ? ' · Honor'
                                        : ' · Hadir'
                                      : ''}
                                  </div>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Drawer 2: Offline Laporan Generator */}
                  {activeTool === 'ai' && (
                    <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-teal-950 flex items-center gap-1.5">
                            <FileText className="w-4 h-4 text-teal-600" />
                            Penyusun Narasi Laporan Kegiatan BOS (Otomatis &amp; Offline)
                          </div>
                          <p className="text-xs text-teal-800 mt-0.5">
                            Merangkai Latar Belakang, Tujuan, Pelaksanaan, Hasil, dan Penutup langsung dari data transaksi tanpa internet atau akun.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleGenerateAutoLaporan}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          <Wand2 className="w-4 h-4" />
                          Susun / Perbarui Narasi
                        </button>
                      </div>

                      <input
                        type="text"
                        value={aiCatatan}
                        onChange={(e) => setAiCatatan(e.target.value)}
                        placeholder="Opsional: tambahkan keterangan singkat kegiatan (misal: diikuti 25 guru kelas di aula sekolah)"
                        className="w-full px-3 py-2 text-xs bg-white border border-teal-300 rounded-lg"
                      />
                      {laporanNotice && (
                        <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5" />
                          {laporanNotice}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Drawer 3: Inline Document Numbers, Rekanan & Pelaksana Editor */}
                  {activeTool === 'editor' && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      <div className="sm:col-span-2 lg:col-span-3 pb-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {masterRekanan.length > 0 && (
                            <>
                              <Store className="w-4 h-4 text-emerald-600" />
                              <span className="font-semibold text-slate-700">Rekanan:</span>
                              <select
                                value=""
                                onChange={(e) => {
                                  const found = masterRekanan.find((r) => r.id === e.target.value);
                                  if (found) {
                                    onUpdateTransaction({
                                      ...activeTrx,
                                      penerima: found.nama,
                                      alamatPenerima: found.alamat ?? activeTrx.alamatPenerima,
                                      npwpPenerima: found.npwp ?? activeTrx.npwpPenerima,
                                      bankPenerima: found.bank ?? activeTrx.bankPenerima,
                                      rekeningPenerima: found.rekening ?? activeTrx.rekeningPenerima,
                                    });
                                  }
                                }}
                                className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                              >
                                <option value="" disabled>
                                  -- Pilih Master Rekanan ({activeTrx.penerima}) --
                                </option>
                                {masterRekanan.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.nama}
                                  </option>
                                ))}
                              </select>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={handleAutoNumberCurrentTrx}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          Buat Nomor Surat Otomatis
                        </button>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          Nomor Surat Pesanan
                        </label>
                        <input
                          type="text"
                          value={activeTrx.spjDetails.nomorSuratPesanan}
                          onChange={(e) =>
                            handleUpdateSpjDetails({ nomorSuratPesanan: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          Tanggal Pemesanan (Pesanan &amp; Undangan)
                        </label>
                        <input
                          type="date"
                          value={activeTrx.spjDetails.tanggalPesanan}
                          onChange={(e) =>
                            handleUpdateSpjDetails({
                              tanggalPesanan: e.target.value,
                              tanggalUndangan: e.target.value,
                              tanggalSuratTugas: e.target.value,
                            })
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block font-semibold text-slate-600">
                            Tanggal Terima Barang (BAPB &amp; Kwitansi)
                          </label>
                          {activeTrx.spjDetails.tanggalBapb !== activeTrx.spjDetails.tanggalPesanan && (
                            <button
                              type="button"
                              onClick={() => {
                                const tgl = activeTrx.spjDetails.tanggalPesanan;
                                const { bulan, semester } = getMonthAndSemester(tgl);
                                onUpdateTransaction({
                                  ...activeTrx,
                                  tanggal: tgl,
                                  bulan,
                                  semester,
                                  spjDetails: {
                                    ...activeTrx.spjDetails,
                                    tanggalBapb: tgl,
                                    batasPengiriman: tgl,
                                  },
                                });
                              }}
                              className="text-[11px] font-semibold text-teal-700 hover:underline"
                            >
                              Samakan Tgl Pesan
                            </button>
                          )}
                        </div>
                        <input
                          type="date"
                          value={activeTrx.spjDetails.tanggalBapb}
                          onChange={(e) => {
                            const val = e.target.value;
                            const { bulan, semester } = getMonthAndSemester(val);
                            onUpdateTransaction({
                              ...activeTrx,
                              tanggal: val,
                              bulan,
                              semester,
                              spjDetails: {
                                ...activeTrx.spjDetails,
                                tanggalBapb: val,
                                batasPengiriman: val,
                              },
                            });
                          }}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">Nomor BAPB</label>
                        <input
                          type="text"
                          value={activeTrx.spjDetails.nomorBapb}
                          onChange={(e) => handleUpdateSpjDetails({ nomorBapb: e.target.value })}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          Nomor Surat Tugas
                        </label>
                        <input
                          type="text"
                          value={activeTrx.spjDetails.nomorSuratTugas}
                          onChange={(e) =>
                            handleUpdateSpjDetails({ nomorSuratTugas: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          Nomor Undangan
                        </label>
                        <input
                          type="text"
                          value={activeTrx.spjDetails.nomorUndangan}
                          onChange={(e) =>
                            handleUpdateSpjDetails({ nomorUndangan: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          Waktu &amp; Tempat Acara
                        </label>
                        <input
                          type="text"
                          value={`${activeTrx.spjDetails.waktuAcara} | ${activeTrx.spjDetails.tempatAcara}`}
                          onChange={(e) => {
                            const [w, t] = e.target.value.split('|');
                            handleUpdateSpjDetails({
                              waktuAcara: (w ?? '').trim(),
                              tempatAcara: (t ?? activeTrx.spjDetails.tempatAcara).trim(),
                            });
                          }}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          Nama Pelaksana (Laporan)
                        </label>
                        <input
                          type="text"
                          value={activeTrx.spjDetails.pelaksanaNama ?? ''}
                          onChange={(e) =>
                            handleUpdateSpjDetails({ pelaksanaNama: e.target.value })
                          }
                          placeholder={schoolProfile.bendaharaNama}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          NIP Pelaksana (Laporan)
                        </label>
                        <input
                          type="text"
                          value={activeTrx.spjDetails.pelaksanaNip ?? ''}
                          onChange={(e) => handleUpdateSpjDetails({ pelaksanaNip: e.target.value })}
                          placeholder={schoolProfile.bendaharaNip}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          NPWP Penerima (Kwitansi)
                        </label>
                        <input
                          type="text"
                          value={activeTrx.npwpPenerima ?? ''}
                          onChange={(e) =>
                            onUpdateTransaction({ ...activeTrx, npwpPenerima: e.target.value })
                          }
                          placeholder="Opsional"
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          Bank Penerima (Kwitansi)
                        </label>
                        <input
                          type="text"
                          value={activeTrx.bankPenerima ?? ''}
                          onChange={(e) =>
                            onUpdateTransaction({ ...activeTrx, bankPenerima: e.target.value })
                          }
                          placeholder="Contoh: Bank Jateng"
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          No. Rekening Penerima (Kwitansi)
                        </label>
                        <input
                          type="text"
                          value={activeTrx.rekeningPenerima ?? ''}
                          onChange={(e) =>
                            onUpdateTransaction({ ...activeTrx, rekeningPenerima: e.target.value })
                          }
                          placeholder="Opsional"
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono"
                        />
                      </div>

                      {activeTrx.selectedLampiran.laporan && (
                        <div className="sm:col-span-2 lg:col-span-3 space-y-2 pt-2 border-t border-slate-200">
                          <label className="block font-bold text-slate-700">
                            Isi Narasi Laporan Kegiatan
                          </label>
                          <input
                            type="text"
                            value={activeTrx.spjDetails.judulLaporan}
                            onChange={(e) =>
                              handleUpdateSpjDetails({ judulLaporan: e.target.value })
                            }
                            placeholder="Judul Laporan"
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-semibold"
                          />
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            <textarea
                              rows={3}
                              value={activeTrx.spjDetails.latarBelakang}
                              onChange={(e) =>
                                handleUpdateSpjDetails({ latarBelakang: e.target.value })
                              }
                              placeholder="I. Latar Belakang"
                              className="w-full p-2 bg-white border border-slate-300 rounded"
                            />
                            <textarea
                              rows={3}
                              value={activeTrx.spjDetails.tujuanLaporan}
                              onChange={(e) =>
                                handleUpdateSpjDetails({ tujuanLaporan: e.target.value })
                              }
                              placeholder="II. Tujuan Kegiatan"
                              className="w-full p-2 bg-white border border-slate-300 rounded"
                            />
                            <textarea
                              rows={3}
                              value={activeTrx.spjDetails.pelaksanaanLaporan}
                              onChange={(e) =>
                                handleUpdateSpjDetails({ pelaksanaanLaporan: e.target.value })
                              }
                              placeholder="III. Waktu dan Pelaksanaan"
                              className="w-full p-2 bg-white border border-slate-300 rounded"
                            />
                            <textarea
                              rows={3}
                              value={activeTrx.spjDetails.hasilLaporan}
                              onChange={(e) =>
                                handleUpdateSpjDetails({ hasilLaporan: e.target.value })
                              }
                              placeholder="IV. Hasil yang Dicapai"
                              className="w-full p-2 bg-white border border-slate-300 rounded"
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={activeTrx.spjDetails.penutupLaporan}
                            onChange={(e) =>
                              handleUpdateSpjDetails({ penutupLaporan: e.target.value })
                            }
                            placeholder="V. Penutup"
                            className="w-full p-2 bg-white border border-slate-300 rounded"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="p-6 text-center text-sm text-slate-500">
              Belum ada transaksi belanja yang dapat dicetak.
            </div>
          ))}

        {/* PANEL MODE 2: CETAK SEMUA SPJ */}
        {printMode === 'all_spj' && (
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-700">Periode BPU:</span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSemester('all');
                      onChangeMonth('all');
                    }}
                    className={`px-3 py-1 rounded-md font-semibold whitespace-nowrap ${
                      filterSemester === 'all' && filterMonth === 'all'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    1 Tahun Penuh
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSemester(1);
                      onChangeMonth('all');
                    }}
                    className={`px-3 py-1 rounded-md font-semibold whitespace-nowrap ${
                      filterSemester === 1 && filterMonth === 'all'
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Semester 1
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSemester(2);
                      onChangeMonth('all');
                    }}
                    className={`px-3 py-1 rounded-md font-semibold whitespace-nowrap ${
                      filterSemester === 2 && filterMonth === 'all'
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Semester 2
                  </button>
                </div>
                <select
                  value={filterMonth}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'all') onChangeMonth('all');
                    else {
                      const m = Number(v);
                      onChangeMonth(m);
                      onChangeSemester(m <= 6 ? 1 : 2);
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">Semua Bulan</option>
                  {BULAN_NAMES.map((b, idx) => (
                    <option key={b} value={idx + 1}>
                      Bulan {b}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative min-w-[220px] flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={bulkSearch}
                  onChange={(e) => setBulkSearch(e.target.value)}
                  placeholder="Filter No. BPU atau uraian..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-slate-700 mr-1">
                  Lampiran Cetak Massal:
                </span>
                <button
                  type="button"
                  onClick={() => setBulkPreset('individual')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    bulkPreset === 'individual'
                      ? 'bg-teal-700 border-teal-700 text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Sesuai Masing-Masing BPU
                </button>
                {PRESET_LIST.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setBulkPreset(p.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      bulkPreset === p.id
                        ? 'bg-teal-700 border-teal-700 text-white'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={forceShowTaxOnKwitansi}
                    onChange={(e) => setForceShowTaxOnKwitansi(e.target.checked)}
                    className="rounded border-slate-300 text-teal-600"
                  />
                  Tampilkan Potongan Pajak di Kwitansi
                </label>

                {bulkPreset !== 'individual' &&
                  onUpdateTransactionsBatch &&
                  bulkBelanja.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextLampiran = createEmptyLampiran(bulkPreset);
                        onUpdateTransactionsBatch(
                          bulkBelanja.map((t) => ({ ...t, selectedLampiran: nextLampiran }))
                        );
                        setBulkSavedNotice(
                          `Paket lampiran diterapkan ke ${bulkBelanja.length} BPU.`
                        );
                        setTimeout(() => setBulkSavedNotice(''), 2500);
                      }}
                      className="text-xs font-semibold text-teal-800 hover:underline whitespace-nowrap"
                    >
                      Simpan ke {bulkBelanja.length} BPU
                    </button>
                  )}
              </div>
            </div>

            {bulkSavedNotice && (
              <div className="text-xs font-semibold text-emerald-700">{bulkSavedNotice}</div>
            )}
          </div>
        )}

        {/* PANEL MODE 3 & 4: CETAK REKAP BKU / REKAP PAJAK DAERAH */}
        {(printMode === 'rekap' || printMode === 'rekap_pajak_daerah') && (
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold text-slate-700">Periode Laporan Cetak:</span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => {
                  onChangeSemester('all');
                  onChangeMonth('all');
                }}
                className={`px-3 py-1 rounded-md font-semibold ${
                  filterSemester === 'all' && filterMonth === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                1 Tahun Penuh
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeSemester(1);
                  onChangeMonth('all');
                }}
                className={`px-3 py-1 rounded-md font-semibold ${
                  filterSemester === 1 && filterMonth === 'all'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Semester 1
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeSemester(2);
                  onChangeMonth('all');
                }}
                className={`px-3 py-1 rounded-md font-semibold ${
                  filterSemester === 2 && filterMonth === 'all'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Semester 2
              </button>
            </div>
            <select
              value={filterMonth}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'all') onChangeMonth('all');
                else {
                  const m = Number(v);
                  onChangeMonth(m);
                  onChangeSemester(m <= 6 ? 1 : 2);
                }
              }}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Pilih Per Bulan (Semua Bulan)</option>
              {BULAN_NAMES.map((b, idx) => (
                <option key={b} value={idx + 1}>
                  Bulan {b}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* PREVIEW TABS FOR SINGLE BPU MODE */}
      {printMode === 'spj' && activeTrx && activeAttachmentsList.length > 0 && (
        <div className="no-print max-w-[210mm] mx-auto flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-2">
          <button
            type="button"
            onClick={() => setPreviewFocus('all')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
              previewFocus === 'all'
                ? 'bg-slate-800 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Semua Dokumen ({activeAttachmentsList.length})
          </button>
          {activeAttachmentsList.map((opt, i) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setPreviewFocus(opt.key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                previewFocus === opt.key
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {i + 1}. {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* PREVIEW TABS FOR BULK ALL-SPJ MODE */}
      {printMode === 'all_spj' && bulkBelanja.length > 0 && (
        <div className="no-print max-w-[210mm] mx-auto flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-2">
          <button
            type="button"
            onClick={() => setBulkPreviewId('all')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
              bulkPreviewId === 'all'
                ? 'bg-slate-800 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Pratinjau Semua BPU ({bulkBelanja.length})
          </button>
          {bulkBelanja.map((trx) => (
            <button
              key={trx.id}
              type="button"
              onClick={() => setBulkPreviewId(trx.id)}
              className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg transition-colors whitespace-nowrap ${
                bulkPreviewId === trx.id
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {trx.noBpu || 'Tanpa BPU'}
            </button>
          ))}
        </div>
      )}

      {/* PRINTABLE PREVIEW SHEETS: SINGLE BPU */}
      {printMode === 'spj' && activeTrx && (
        <div className="space-y-6">
          {activeAttachmentsList.length === 0 && (
            <div className="no-print bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
              <FileText className="w-8 h-8 mx-auto text-slate-400 mb-2" />
              <p className="text-sm font-semibold text-slate-700">
                Belum ada dokumen yang dicentang.
              </p>
            </div>
          )}

          <SpjDocumentSheets
            trx={activeTrx}
            schoolProfile={schoolProfile}
            tahun={tahun}
            rkasItems={yearData.rkasItems}
            forceShowTaxOnKwitansi={forceShowTaxOnKwitansi}
            visibleOnScreenFilter={(key) => previewFocus === 'all' || previewFocus === key}
          />
        </div>
      )}

      {/* PRINTABLE PREVIEW SHEETS: ALL SPJ */}
      {printMode === 'all_spj' && (
        <div className="space-y-6">
          {bulkBelanja.length === 0 ? (
            <div className="no-print bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
              <FileText className="w-8 h-8 mx-auto text-slate-400 mb-2" />
              <p className="text-sm font-semibold text-slate-700">
                Tidak ada transaksi belanja pada filter periode ini.
              </p>
            </div>
          ) : (
            bulkBelanja.map((trx) => {
              const isFocused = bulkPreviewId === 'all' || bulkPreviewId === trx.id;
              return (
                <SpjDocumentSheets
                  key={trx.id}
                  trx={trx}
                  schoolProfile={schoolProfile}
                  tahun={tahun}
                  rkasItems={yearData.rkasItems}
                  forceShowTaxOnKwitansi={forceShowTaxOnKwitansi}
                  lampiranOverride={bulkOverrideMap}
                  visibleOnScreenFilter={() => isFocused}
                  bannerPrefix={`${trx.noBpu || 'Tanpa BPU'} — ${trx.uraian}`}
                />
              );
            })
          )}
        </div>
      )}

      {/* MODE REKAP BKU BULANAN / SEMESTERAN */}
      {printMode === 'rekap' && (
        <div className="print-sheet spj-doc bg-white border border-slate-300 shadow-xs rounded-lg px-6 py-7 sm:px-[16mm] sm:py-[14mm] max-w-[210mm] mx-auto text-[10pt]">
          <KopSuratPrint profile={schoolProfile} />

          <div className="text-center mb-5">
            <div className="text-[12pt] font-bold uppercase tracking-[0.03em]">
              BUKU KAS UMUM (BKU) &amp; REKAPITULASI REALISASI BOS
            </div>
            <div className="text-[10.5pt] font-bold uppercase mt-0.5">{rekapPeriodTitle}</div>
          </div>

          <table className="w-full border-collapse border border-black text-[9pt] mb-6">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-black py-1.5 px-1.5 text-center w-8">No</th>
                <th className="border border-black py-1.5 px-1.5 text-center w-22">Tanggal</th>
                <th className="border border-black py-1.5 px-1.5 text-left w-24">No. BPU</th>
                <th className="border border-black py-1.5 px-2 text-left">Uraian Transaksi</th>
                <th className="border border-black py-1.5 px-1.5 text-center w-20">Sumber</th>
                <th className="border border-black py-1.5 px-1.5 text-right w-24">Penerimaan</th>
                <th className="border border-black py-1.5 px-1.5 text-right w-24">Pengeluaran</th>
                <th className="border border-black py-1.5 px-1.5 text-right w-24">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {balances.saldoTotalBeforePeriod > 0 && (
                <tr className="bg-slate-50/60 italic">
                  <td className="border border-black py-1.5 px-1.5 text-center">-</td>
                  <td className="border border-black py-1.5 px-1.5 text-center">-</td>
                  <td className="border border-black py-1.5 px-1.5">-</td>
                  <td className="border border-black py-1.5 px-2 font-semibold">
                    Saldo Awal / Pindahan Periode Sebelumnya
                  </td>
                  <td className="border border-black py-1.5 px-1.5 text-center">-</td>
                  <td className="border border-black py-1.5 px-1.5 text-right tabular-nums">-</td>
                  <td className="border border-black py-1.5 px-1.5 text-right tabular-nums">-</td>
                  <td className="border border-black py-1.5 px-1.5 text-right font-semibold tabular-nums">
                    {formatAngka(balances.saldoTotalBeforePeriod)}
                  </td>
                </tr>
              )}
              {rekapRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="border border-black py-6 text-center">
                    Tidak ada transaksi pada periode ini.
                  </td>
                </tr>
              ) : (
                rekapRows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="border border-black py-1.5 px-1.5 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-black py-1.5 px-1.5 text-center tabular-nums">
                      {row.tanggal}
                    </td>
                    <td className="border border-black py-1.5 px-1.5 tabular-nums">
                      {row.jenisTransaksi === 'Tarik Tunai' ||
                      row.jenisTransaksi === 'Setor Tunai' ||
                      row.jenisTransaksi === 'Penerimaan'
                        ? '-'
                        : row.noBpu || row.noBuktiLain || '-'}
                    </td>
                    <td className="border border-black py-1.5 px-2">
                      {row.uraian}
                      {row.jenisTransaksi === 'Tarik Tunai' && (
                        <span className="block text-[8pt] italic">
                          (Pergeseran Kas: Bank ke Tunai sebesar {formatRupiah(row.totalBruto)})
                        </span>
                      )}
                      {row.jenisTransaksi === 'Setor Tunai' && (
                        <span className="block text-[8pt] italic">
                          (Pergeseran Kas: Tunai ke Bank sebesar {formatRupiah(row.totalBruto)})
                        </span>
                      )}
                      {row.pajak.kenaPajak && row.pajak.totalPajak > 0 && (
                        <span className="block text-[8pt] italic">
                          (Pajak {row.pajak.jenisPajak}: {formatRupiah(row.pajak.totalPajak)})
                        </span>
                      )}
                    </td>
                    <td className="border border-black py-1.5 px-1.5 text-center">
                      {row.sumberDana}
                    </td>
                    <td className="border border-black py-1.5 px-1.5 text-right tabular-nums">
                      {row.masuk > 0 ? formatAngka(row.masuk) : '-'}
                    </td>
                    <td className="border border-black py-1.5 px-1.5 text-right tabular-nums">
                      {row.keluar > 0 ? formatAngka(row.keluar) : '-'}
                    </td>
                    <td className="border border-black py-1.5 px-1.5 text-right font-semibold tabular-nums">
                      {formatAngka(row.saldo)}
                    </td>
                  </tr>
                ))
              )}
              <tr className="font-bold bg-slate-50">
                <td colSpan={5} className="border border-black py-1.5 px-2 text-right">
                  JUMLAH MUTASI PERIODE INI &amp; SALDO AKHIR
                </td>
                <td className="border border-black py-1.5 px-1.5 text-right tabular-nums">
                  {formatAngka(rekapRows.reduce((a, b) => a + b.masuk, 0))}
                </td>
                <td className="border border-black py-1.5 px-1.5 text-right tabular-nums">
                  {formatAngka(rekapRows.reduce((a, b) => a + b.keluar, 0))}
                </td>
                <td className="border border-black py-1.5 px-1.5 text-right tabular-nums">
                  {formatAngka(balances.saldoTotalAkhir)}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="avoid-break border border-black px-4 py-2.5 mb-5 text-[9.5pt] flex flex-wrap justify-between gap-4 bg-slate-50">
            <div>
              Saldo Bank: <strong className="tabular-nums">{formatRupiah(balances.saldoBankAkhir)}</strong>
            </div>
            <div>
              Dana Tunai (Kas):{' '}
              <strong className="tabular-nums">{formatRupiah(balances.saldoTunaiAkhir)}</strong>
            </div>
            <div>
              Total Sisa Saldo:{' '}
              <strong className="tabular-nums">{formatRupiah(balances.saldoTotalAkhir)}</strong>
            </div>
          </div>

          <div className="avoid-break grid grid-cols-2 gap-8 text-center text-[10.5pt] mt-6">
            <div>
              <div>Mengetahui,</div>
              <div>Kepala {schoolProfile.namaSekolah}</div>
              <div className="h-16" />
              <div className="font-bold underline">{schoolProfile.kepalaSekolahNama}</div>
              <div className="tabular-nums">NIP. {schoolProfile.kepalaSekolahNip}</div>
            </div>
            <div>
              <div>
                {schoolProfile.kabupatenKota}, {formatTanggalIndonesia(`${tahun}-12-31`)}
              </div>
              <div>Bendahara Dana BOS</div>
              <div className="h-16" />
              <div className="font-bold underline">{schoolProfile.bendaharaNama}</div>
              <div className="tabular-nums">NIP. {schoolProfile.bendaharaNip}</div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 4: REKAPAN OTOMATIS KHUSUS PAJAK DAERAH */}
      {printMode === 'rekap_pajak_daerah' && (
        <div className="print-sheet spj-doc bg-white border border-slate-300 shadow-xs rounded-lg px-6 py-7 sm:px-[16mm] sm:py-[14mm] max-w-[210mm] mx-auto text-[10pt]">
          <KopSuratPrint profile={schoolProfile} />

          <div className="text-center mb-5">
            <div className="text-[12pt] font-bold uppercase tracking-[0.03em]">
              REKAPITULASI PEMUNGUTAN &amp; PENYETORAN PAJAK DAERAH
            </div>
            <div className="text-[10.5pt] font-bold uppercase mt-0.5">{rekapPeriodTitle}</div>
          </div>

          <table className="w-full border-collapse border border-black text-[9pt] mb-5">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-black py-1.5 px-1.5 text-center w-8">No</th>
                <th className="border border-black py-1.5 px-1.5 text-center w-22">Tanggal</th>
                <th className="border border-black py-1.5 px-1.5 text-left w-24">No. BPU</th>
                <th className="border border-black py-1.5 px-2 text-left">
                  Uraian Transaksi / Rekanan
                </th>
                <th className="border border-black py-1.5 px-1.5 text-center w-20">Sumber</th>
                <th className="border border-black py-1.5 px-1.5 text-right w-24">
                  Nilai Bruto (Rp)
                </th>
                <th className="border border-black py-1.5 px-1.5 text-right w-24">
                  Pajak Daerah (Rp)
                </th>
                <th className="border border-black py-1.5 px-1.5 text-center w-24">Status Setor</th>
              </tr>
            </thead>
            <tbody>
              {pajakDaerahRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="border border-black py-6 text-center italic">
                    NIHIL — Belum ada transaksi belanja yang dikenakan Pajak Daerah pada periode ini.
                  </td>
                </tr>
              ) : (
                pajakDaerahRows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="border border-black py-1.5 px-1.5 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-black py-1.5 px-1.5 text-center tabular-nums">
                      {row.tanggal}
                    </td>
                    <td className="border border-black py-1.5 px-1.5 tabular-nums">
                      {row.noBpu || '-'}
                    </td>
                    <td className="border border-black py-1.5 px-2">
                      <div className="font-semibold">{row.uraian}</div>
                      <div className="text-[8pt]">Rekanan: {row.penerima}</div>
                    </td>
                    <td className="border border-black py-1.5 px-1.5 text-center">
                      {row.sumberDana}
                    </td>
                    <td className="border border-black py-1.5 px-1.5 text-right tabular-nums">
                      {formatAngka(row.totalBruto)}
                    </td>
                    <td className="border border-black py-1.5 px-1.5 text-right font-semibold tabular-nums">
                      {formatAngka(row.pajak.pajakDaerah)}
                    </td>
                    <td className="border border-black py-1.5 px-1.5 text-center text-[8.5pt]">
                      {row.pajak.sudahDisetor
                        ? row.pajak.ntpn
                          ? `Lunas (${row.pajak.ntpn})`
                          : 'Sudah Disetor'
                        : 'Belum Disetor'}
                    </td>
                  </tr>
                ))
              )}
              <tr className="font-bold bg-slate-50">
                <td colSpan={5} className="border border-black py-1.5 px-2 text-right">
                  JUMLAH TOTAL PAJAK DAERAH
                </td>
                <td className="border border-black py-1.5 px-1.5 text-right tabular-nums">
                  {formatAngka(pajakDaerahRows.reduce((a, b) => a + b.totalBruto, 0))}
                </td>
                <td className="border border-black py-1.5 px-1.5 text-right tabular-nums">
                  {formatAngka(totalPajakDaerah)}
                </td>
                <td className="border border-black py-1.5 px-1.5 text-center">-</td>
              </tr>
            </tbody>
          </table>

          <div className="avoid-break border border-black px-4 py-2.5 mb-5 text-[9.5pt] flex flex-wrap justify-between gap-4 bg-slate-50">
            <div>
              Total Pajak Daerah:{' '}
              <strong className="tabular-nums">{formatRupiah(totalPajakDaerah)}</strong>
            </div>
            <div>
              Sudah Disetor:{' '}
              <strong className="tabular-nums">{formatRupiah(totalPajakDaerahSetor)}</strong>
            </div>
            <div>
              Belum Disetor:{' '}
              <strong className="tabular-nums">{formatRupiah(totalPajakDaerahBelum)}</strong>
            </div>
          </div>

          <div className="avoid-break grid grid-cols-2 gap-8 text-center text-[10.5pt] mt-6">
            <div>
              <div>Mengetahui,</div>
              <div>Kepala {schoolProfile.namaSekolah}</div>
              <div className="h-16" />
              <div className="font-bold underline">{schoolProfile.kepalaSekolahNama}</div>
              <div className="tabular-nums">NIP. {schoolProfile.kepalaSekolahNip}</div>
            </div>
            <div>
              <div>
                {schoolProfile.kabupatenKota}, {formatTanggalIndonesia(`${tahun}-12-31`)}
              </div>
              <div>Bendahara Dana BOS</div>
              <div className="h-16" />
              <div className="font-bold underline">{schoolProfile.bendaharaNama}</div>
              <div className="tabular-nums">NIP. {schoolProfile.bendaharaNip}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
