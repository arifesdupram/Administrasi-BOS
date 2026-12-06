import React, { useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckSquare,
  FileText,
  Layers,
  Lock,
  Plus,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  BarangItem,
  BkuTransaction,
  JenisTransaksi,
  LAMPIRAN_OPTIONS,
  MasterPegawai,
  MasterRekanan,
  PesertaItem,
  RkasItem,
  SchoolProfile,
  SumberDanaType,
} from '../types/bos';
import {
  BULAN_NAMES,
  calculateTaxFromPreset,
  createEmptyLampiran,
  createEmptyPajak,
  createEmptySpjDetails,
  formatRupiah,
  generateNextBpuNumber,
  generateNextSpjNumbers,
  getMonthAndSemester,
  isHonorRecipient,
  LampiranPresetKey,
  TaxPresetKey,
} from '../utils/formatters';

interface TransactionModalProps {
  isOpen: boolean;
  tahunAktif: number;
  schoolProfile: SchoolProfile;
  rkasItems: RkasItem[];
  masterPegawai: MasterPegawai[];
  masterRekanan: MasterRekanan[];
  existingTransactions?: BkuTransaction[];
  lockedMonths?: number[];
  initialTransaction?: BkuTransaction | null;
  onClose: () => void;
  onSave: (trx: BkuTransaction) => void;
  onQuickAddRekanan?: (rek: MasterRekanan) => void;
  onQuickAddPegawai?: (peg: MasterPegawai) => void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  tahunAktif,
  schoolProfile,
  rkasItems,
  masterPegawai,
  masterRekanan,
  existingTransactions = [],
  lockedMonths = [],
  initialTransaction,
  onClose,
  onSave,
  onQuickAddRekanan,
  onQuickAddPegawai,
}) => {
  const defaultDate = `${tahunAktif}-03-10`;
  const [activeTab, setActiveTab] = useState<'umum' | 'barang' | 'peserta' | 'lampiran'>('umum');
  const [pickerTarget, setPickerTarget] = useState<'honor' | 'hadir' | null>(null);
  const [pickedPegawaiIds, setPickedPegawaiIds] = useState<Record<string, boolean>>({});
  const [rekananSavedMsg, setRekananSavedMsg] = useState('');

  const [form, setForm] = useState<BkuTransaction>(() => {
    if (initialTransaction) {
      return JSON.parse(JSON.stringify(initialTransaction)) as BkuTransaction;
    }
    const nextBpu = generateNextBpuNumber(existingTransactions, tahunAktif);
    const nextNumbers = generateNextSpjNumbers(existingTransactions, tahunAktif);
    const baseSpj = createEmptySpjDetails(defaultDate, '', schoolProfile.alamat);
    return {
      id: `trx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tahunAnggaran: tahunAktif,
      tanggal: defaultDate,
      bulan: 3,
      semester: 1,
      jenisTransaksi: 'Belanja',
      noBpu: nextBpu,
      noBuktiLain: '',
      sumberDana: 'Reguler',
      sumberDanaCustom: '',
      kodeKegiatan: '',
      kodeRekening: '',
      uraian: '',
      penerima: '',
      alamatPenerima: '',
      npwpPenerima: '',
      bankPenerima: '',
      rekeningPenerima: '',
      totalBruto: 0,
      pajak: createEmptyPajak(),
      totalNetto: 0,
      metodeBayar: 'Non-Tunai',
      items: [
        {
          id: `itm_${Date.now()}`,
          namaBarang: '',
          volume: 1,
          satuan: 'Unit',
          hargaSatuan: 0,
          jumlah: 0,
          kondisi: 'Baik / Sesuai',
        },
      ],
      peserta: [],
      selectedLampiran: createEmptyLampiran('bhp'),
      spjDetails: { ...baseSpj, ...nextNumbers },
      createdAt: new Date().toISOString(),
    };
  });

  const [sameDeliveryDate, setSameDeliveryDate] = useState<boolean>(() =>
    initialTransaction
      ? initialTransaction.spjDetails.tanggalPesanan === initialTransaction.spjDetails.tanggalBapb
      : true
  );

  const [bulkPasteText, setBulkPasteText] = useState('');
  const [showBulkPaste, setShowBulkPaste] = useState(false);

  if (!isOpen) return null;

  const isBelanja = form.jenisTransaksi === 'Belanja';
  const isSimpleCashFlow = !isBelanja; // Penerimaan, Tarik Tunai, Setor Tunai
  const isCashTransfer = form.jenisTransaksi === 'Tarik Tunai' || form.jenisTransaksi === 'Setor Tunai';

  const recalcTotals = (nextItems: BarangItem[], nextPajak = form.pajak, manualBruto?: number) => {
    const itemsSum = nextItems.reduce((acc, it) => acc + it.jumlah, 0);
    const bruto =
      manualBruto !== undefined
        ? manualBruto
        : form.jenisTransaksi === 'Belanja' && nextItems.length > 0 && itemsSum > 0
          ? itemsSum
          : form.totalBruto;
    const totalPajak = nextPajak.kenaPajak
      ? nextPajak.ppn + nextPajak.pph21 + nextPajak.pph22 + nextPajak.pph23 + nextPajak.pajakDaerah
      : 0;
    return {
      totalBruto: bruto,
      pajak: { ...nextPajak, totalPajak },
      totalNetto: Math.max(0, bruto - totalPajak),
    };
  };

  const handleJenisChange = (jenis: JenisTransaksi) => {
    const isNextBelanja = jenis === 'Belanja';
    if (!isNextBelanja) {
      setActiveTab('umum');
    }
    const clearedBpu = isNextBelanja
      ? form.noBpu || generateNextBpuNumber(existingTransactions, tahunAktif)
      : '';
    const nextLampiran = isNextBelanja
      ? form.selectedLampiran
      : createEmptyLampiran('none');
    const nextPajak = isNextBelanja ? form.pajak : createEmptyPajak();

    setForm((prev) => ({
      ...prev,
      jenisTransaksi: jenis,
      noBpu: clearedBpu,
      metodeBayar:
        jenis === 'Penerimaan'
          ? 'Non-Tunai'
          : jenis === 'Tarik Tunai' || jenis === 'Setor Tunai'
            ? 'Tunai'
            : prev.metodeBayar,
      selectedLampiran: nextLampiran,
      pajak: nextPajak,
      totalNetto: isNextBelanja ? prev.totalBruto - nextPajak.totalPajak : prev.totalBruto,
    }));
  };

  const handleRkasPick = (rkasId: string) => {
    const found = rkasItems.find((r) => r.id === rkasId);
    if (!found) return;
    setForm((prev) => ({
      ...prev,
      kodeKegiatan: found.kodeKegiatan,
      kodeRekening: found.kodeRekening,
      sumberDana: found.sumberDana,
      uraian: prev.uraian || found.uraian,
    }));
  };

  const handleItemChange = (index: number, patch: Partial<BarangItem>) => {
    const updated = [...form.items];
    const current = { ...updated[index], ...patch };
    current.jumlah = Math.round((current.volume || 0) * (current.hargaSatuan || 0));
    updated[index] = current;
    const totals = recalcTotals(updated);
    setForm((prev) => ({ ...prev, items: updated, ...totals }));
  };

  const handleAddItem = () => {
    const updated = [
      ...form.items,
      {
        id: `itm_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        namaBarang: '',
        volume: 1,
        satuan: 'Buah',
        hargaSatuan: 0,
        jumlah: 0,
        kondisi: 'Baik / Sesuai',
      },
    ];
    setForm((prev) => ({ ...prev, items: updated }));
  };

  const handleBulkPasteImport = () => {
    const lines = bulkPasteText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const parsedItems: BarangItem[] = lines.map((line, i) => {
      const cols = line.includes('\t') ? line.split('\t') : line.split(',');
      const namaBarang = (cols[0] ?? `Item ${i + 1}`).trim();
      const volume = Math.max(1, Number((cols[1] ?? '1').replace(/[^\d.]/g, '')) || 1);
      const satuan = (cols[2] ?? 'Unit').trim() || 'Unit';
      const hargaSatuan = Number((cols[3] ?? '0').replace(/[^\d]/g, '')) || 0;
      return {
        id: `itm_bulk_${Date.now()}_${i}`,
        namaBarang,
        volume,
        satuan,
        hargaSatuan,
        jumlah: volume * hargaSatuan,
        kondisi: 'Baik / Sesuai',
      };
    });

    const cleanedExisting = form.items.filter((x) => x.namaBarang.trim() !== '' || x.jumlah > 0);
    const merged = [...cleanedExisting, ...parsedItems];
    const totals = recalcTotals(merged);
    setForm((prev) => ({ ...prev, items: merged, ...totals }));
    setBulkPasteText('');
    setShowBulkPaste(false);
  };

  const handleAddPeserta = (terimaHonor: boolean) => {
    const newP: PesertaItem = {
      id: `pes_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      nama: '',
      jabatan: terimaHonor ? 'Narasumber / Panitia' : 'Peserta Kegiatan',
      nipGolongan: '',
      instansi: schoolProfile.namaSekolah,
      terimaHonor,
      tampilDiDaftarHadir: true,
      jumlahJamHari: 1,
      tarif: 0,
      bruto: 0,
      pph21: 0,
      netto: 0,
    };
    setForm((prev) => ({ ...prev, peserta: [...prev.peserta, newP] }));
  };

  const handlePesertaChangeById = (id: string, patch: Partial<PesertaItem>) => {
    const updated = form.peserta.map((item) => {
      if (item.id !== id) return item;
      const p = { ...item, ...patch };
      const bruto = Math.round((p.jumlahJamHari ?? 1) * (p.tarif ?? 0));
      if (patch.jumlahJamHari !== undefined || patch.tarif !== undefined) {
        p.bruto = bruto;
        p.netto = Math.max(0, bruto - (p.pph21 ?? 0));
      } else if (patch.pph21 !== undefined || patch.bruto !== undefined) {
        p.netto = Math.max(0, (p.bruto ?? 0) - (p.pph21 ?? 0));
      }
      return p;
    });
    setForm((prev) => ({ ...prev, peserta: updated }));
  };

  const handleApplyTaxPreset = (preset: TaxPresetKey) => {
    const nextPajak = calculateTaxFromPreset(form.totalBruto, preset);
    setForm((prev) => ({
      ...prev,
      pajak: nextPajak,
      totalNetto: Math.max(0, prev.totalBruto - nextPajak.totalPajak),
    }));
  };

  const targetMonth = getMonthAndSemester(form.tanggal).bulan;
  const isTargetMonthLocked = lockedMonths.includes(targetMonth);
  const isOriginalMonthLocked = initialTransaction
    ? lockedMonths.includes(initialTransaction.bulan)
    : false;
  const isPeriodLocked = isTargetMonthLocked || isOriginalMonthLocked;
  const lockedMonthLabel = BULAN_NAMES[(targetMonth || 1) - 1] ?? `Bulan ${targetMonth}`;

  // Peringatan Pagu RKAS
  const matchedRkas = (() => {
    if (!isBelanja || rkasItems.length === 0) return null;
    const keg = form.kodeKegiatan.trim();
    const rek = form.kodeRekening.trim();
    if (!keg && !rek) return null;
    const exact = rkasItems.find(
      (r) =>
        r.sumberDana === form.sumberDana &&
        keg &&
        rek &&
        r.kodeKegiatan.trim() === keg &&
        r.kodeRekening.trim() === rek
    );
    if (exact) return exact;
    return (
      rkasItems.find((r) => {
        if (r.sumberDana !== form.sumberDana) return false;
        const matchKeg = Boolean(keg && r.kodeKegiatan && r.kodeKegiatan !== '-' && r.kodeKegiatan.trim() === keg);
        const matchRek = Boolean(rek && r.kodeRekening && r.kodeRekening !== '-' && r.kodeRekening.trim() === rek);
        return matchKeg || matchRek;
      }) ?? null
    );
  })();

  const rkasBudgetStatus = (() => {
    if (!matchedRkas) return null;
    const realisasiLain = existingTransactions
      .filter((t) => {
        if (t.id === form.id) return false;
        if (t.jenisTransaksi !== 'Belanja') return false;
        if (t.sumberDana !== matchedRkas.sumberDana) return false;
        const matchKeg =
          matchedRkas.kodeKegiatan &&
          matchedRkas.kodeKegiatan !== '-' &&
          t.kodeKegiatan.trim() === matchedRkas.kodeKegiatan.trim();
        const matchRek =
          matchedRkas.kodeRekening &&
          matchedRkas.kodeRekening !== '-' &&
          t.kodeRekening.trim() === matchedRkas.kodeRekening.trim();
        return matchKeg || matchRek;
      })
      .reduce((acc, t) => acc + t.totalBruto, 0);

    const sisaSebelum = matchedRkas.totalAnggaran - realisasiLain;
    const sisaSetelah = sisaSebelum - form.totalBruto;
    return {
      rkas: matchedRkas,
      realisasiLain,
      sisaSebelum,
      sisaSetelah,
      isOverPagu: sisaSetelah < 0,
    };
  })();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPeriodLocked) return;
    const { bulan, semester } = getMonthAndSemester(form.tanggal);
    const tahunAnggaran = Number(form.tanggal.slice(0, 4)) || tahunAktif;

    if (isSimpleCashFlow) {
      const sumberLabel =
        form.sumberDana === 'Lainnya' && form.sumberDanaCustom?.trim()
          ? form.sumberDanaCustom.trim()
          : `BOS ${form.sumberDana}`;
      const autoUraian =
        form.jenisTransaksi === 'Penerimaan'
          ? `Penerimaan Dana ${sumberLabel}`
          : form.jenisTransaksi === 'Tarik Tunai'
            ? `Tarik Tunai Dana ${sumberLabel}`
            : `Setor Tunai Dana ${sumberLabel}`;
      const autoPenerima =
        form.jenisTransaksi === 'Tarik Tunai'
          ? schoolProfile.bendaharaNama || 'Bendahara BOS'
          : 'Rekening Bank BOS Sekolah';
      const autoMetode: 'Tunai' | 'Non-Tunai' =
        form.jenisTransaksi === 'Penerimaan' ? 'Non-Tunai' : 'Tunai';

      onSave({
        ...form,
        bulan,
        semester,
        tahunAnggaran,
        noBpu: '',
        kodeKegiatan: '-',
        kodeRekening: '-',
        uraian: autoUraian,
        penerima: autoPenerima,
        metodeBayar: autoMetode,
        pajak: createEmptyPajak(),
        totalNetto: form.totalBruto,
        items: [],
        peserta: [],
        selectedLampiran: createEmptyLampiran('none'),
      });
      return;
    }

    const cleanedItems = form.items.filter((x) => x.namaBarang.trim() !== '');
    onSave({
      ...form,
      bulan,
      semester,
      tahunAnggaran,
      noBpu: isCashTransfer ? '' : form.noBpu.trim(),
      items: cleanedItems,
    });
  };

  const activeLampiranCount = Object.values(form.selectedLampiran).filter(Boolean).length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {initialTransaction ? 'Edit Transaksi BOS' : 'Catat Transaksi BOS Baru'}
            </h2>
            <p className="text-xs text-slate-500">Tahun Anggaran {tahunAktif}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-Navigation Tabs (Hanya tampil untuk Belanja) */}
        {isBelanja && (
          <div className="flex items-center gap-1 px-6 pt-3 border-b border-slate-200 bg-white overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('umum')}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'umum'
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <FileText className="w-4 h-4" />
              Data Umum &amp; Pajak
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('barang')}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'barang'
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Layers className="w-4 h-4" />
              Rincian Barang ({form.items.filter((i) => i.namaBarang.trim()).length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('peserta')}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'peserta'
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Users className="w-4 h-4" />
              Penerima Honor &amp; Daftar Hadir ({form.peserta.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('lampiran')}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'lampiran'
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <CheckSquare className="w-4 h-4" />
              Pilihan Lampiran Print ({activeLampiranCount})
            </button>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {isPeriodLocked && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950">
              <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Periode {lockedMonthLabel} Sudah Dikunci (Tutup Buku)</div>
                <div className="text-amber-800 mt-0.5">
                  Buka kunci periode di menu BKU &amp; Impor Excel jika ingin mengubah atau menambah transaksi pada bulan ini.
                </div>
              </div>
            </div>
          )}
          {activeTab === 'umum' && (
            <div className="space-y-5">
              {/* Jenis Transaksi Segmented (Tanpa catatan di bawahnya) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">Jenis Transaksi</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['Belanja', 'Penerimaan', 'Tarik Tunai', 'Setor Tunai'] as JenisTransaksi[]).map((j) => {
                    const active = form.jenisTransaksi === j;
                    return (
                      <button
                        key={j}
                        type="button"
                        onClick={() => handleJenisChange(j)}
                        className={`px-3 py-2.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {j}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Form Ringkas untuk Penerimaan, Tarik Tunai, & Setor Tunai (Hanya Tanggal, Sumber Dana, Nominal) */}
              {isSimpleCashFlow ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal</label>
                      <input
                        type="date"
                        required
                        value={form.tanggal}
                        onChange={(e) => {
                          const val = e.target.value;
                          const { bulan, semester } = getMonthAndSemester(val);
                          setForm({ ...form, tanggal: val, bulan, semester });
                        }}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Sumber Dana</label>
                      <select
                        value={form.sumberDana}
                        onChange={(e) =>
                          setForm({ ...form, sumberDana: e.target.value as SumberDanaType })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="Reguler">BOS Reguler</option>
                        <option value="Kinerja">BOS Kinerja</option>
                        <option value="SiLPA Kinerja">SiLPA BOS Kinerja</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Nominal (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={form.totalBruto}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setForm({ ...form, totalBruto: val, totalNetto: val });
                        }}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums font-bold border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  {form.sumberDana === 'Lainnya' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nama Sumber Dana Lainnya
                      </label>
                      <input
                        type="text"
                        placeholder="Contoh: BOS Daerah / Hibah Komite"
                        value={form.sumberDanaCustom ?? ''}
                        onChange={(e) => setForm({ ...form, sumberDanaCustom: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Tanggal Transaksi / Pembayaran
                      </label>
                      <input
                        type="date"
                        required
                        value={form.tanggal}
                        onChange={(e) => {
                          const val = e.target.value;
                          const { bulan, semester } = getMonthAndSemester(val);
                          setForm((prev) => ({
                            ...prev,
                            tanggal: val,
                            bulan,
                            semester,
                            spjDetails: !initialTransaction
                              ? {
                                  ...prev.spjDetails,
                                  tanggalPesanan: val,
                                  batasPengiriman: val,
                                  tanggalBapb: val,
                                  tanggalSuratTugas: val,
                                  tanggalUndangan: val,
                                }
                              : prev.spjDetails,
                          }));
                        }}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-slate-700">Nomor BPU</label>
                        <button
                          type="button"
                          onClick={() => {
                            const trxYear = Number(form.tanggal.slice(0, 4)) || tahunAktif;
                            const others = existingTransactions.filter((t) => t.id !== form.id);
                            setForm((prev) => ({
                              ...prev,
                              noBpu: generateNextBpuNumber(others, trxYear),
                            }));
                          }}
                          className="text-[11px] font-semibold text-teal-700 hover:underline"
                        >
                          Isi Otomatis
                        </button>
                      </div>
                      <input
                        type="text"
                        required
                        placeholder={`Contoh: BPU-001/${tahunAktif}`}
                        value={form.noBpu}
                        onChange={(e) => setForm({ ...form, noBpu: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Sumber Dana</label>
                      <select
                        value={form.sumberDana}
                        onChange={(e) =>
                          setForm({ ...form, sumberDana: e.target.value as SumberDanaType })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="Reguler">BOS Reguler</option>
                        <option value="Kinerja">BOS Kinerja</option>
                        <option value="SiLPA Kinerja">SiLPA BOS Kinerja</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                    </div>
                  </div>

                  {/* Tanggal Pemesanan vs Tanggal Terima Barang (BAPB) */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">
                        Tanggal Surat Pesanan &amp; Tanggal Terima Barang (BAPB)
                      </span>
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-teal-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sameDeliveryDate}
                          onChange={(e) => {
                            const same = e.target.checked;
                            setSameDeliveryDate(same);
                            if (same) {
                              const { bulan, semester } = getMonthAndSemester(form.spjDetails.tanggalPesanan);
                              setForm((prev) => ({
                                ...prev,
                                tanggal: prev.spjDetails.tanggalPesanan,
                                bulan,
                                semester,
                                spjDetails: {
                                  ...prev.spjDetails,
                                  tanggalBapb: prev.spjDetails.tanggalPesanan,
                                  batasPengiriman: prev.spjDetails.tanggalPesanan,
                                },
                              }));
                            }
                          }}
                          className="rounded border-slate-300 text-teal-700"
                        />
                        Tanggal terima sama dengan tanggal pemesanan
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Tanggal Pemesanan (Surat Pesanan &amp; Undangan)
                        </label>
                        <input
                          type="date"
                          value={form.spjDetails.tanggalPesanan}
                          onChange={(e) => {
                            const val = e.target.value;
                            const { bulan, semester } = getMonthAndSemester(val);
                            setForm((prev) => ({
                              ...prev,
                              ...(sameDeliveryDate ? { tanggal: val, bulan, semester } : {}),
                              spjDetails: {
                                ...prev.spjDetails,
                                tanggalPesanan: val,
                                tanggalUndangan: val,
                                tanggalSuratTugas: val,
                                ...(sameDeliveryDate
                                  ? { tanggalBapb: val, batasPengiriman: val }
                                  : {}),
                              },
                            }));
                          }}
                          className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Tanggal Terima Barang (BAPB &amp; Kwitansi)
                        </label>
                        <input
                          type="date"
                          value={form.spjDetails.tanggalBapb}
                          onChange={(e) => {
                            const val = e.target.value;
                            const { bulan, semester } = getMonthAndSemester(val);
                            setSameDeliveryDate(val === form.spjDetails.tanggalPesanan);
                            setForm((prev) => ({
                              ...prev,
                              tanggal: val,
                              bulan,
                              semester,
                              spjDetails: {
                                ...prev.spjDetails,
                                tanggalBapb: val,
                                batasPengiriman: val,
                              },
                            }));
                          }}
                          className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>

                  {form.sumberDana === 'Lainnya' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nama Sumber Dana Lainnya
                      </label>
                      <input
                        type="text"
                        placeholder="Contoh: BOS Daerah / Hibah Komite"
                        value={form.sumberDanaCustom ?? ''}
                        onChange={(e) => setForm({ ...form, sumberDanaCustom: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  )}

                  {/* Link RKAS */}
                  {rkasItems.length > 0 && (
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Ambil Referensi Kegiatan dari RKAS (Opsional)
                      </label>
                      <select
                        defaultValue=""
                        onChange={(e) => handleRkasPick(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="" disabled>
                          -- Pilih pos anggaran RKAS untuk isi otomatis kode &amp; rekening --
                        </option>
                        {rkasItems.map((r) => (
                          <option key={r.id} value={r.id}>
                            [{r.kodeKegiatan}] {r.uraian} ({r.sumberDana} · Pagu{' '}
                            {formatRupiah(r.totalAnggaran)})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Kegiatan</label>
                      <input
                        type="text"
                        placeholder="03.02.01"
                        value={form.kodeKegiatan}
                        onChange={(e) => setForm({ ...form, kodeKegiatan: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Rekening</label>
                      <input
                        type="text"
                        placeholder="5.1.02.01.01.0024"
                        value={form.kodeRekening}
                        onChange={(e) => setForm({ ...form, kodeRekening: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Uraian Transaksi / Nama Kegiatan
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Contoh: Belanja ATK Semester 1"
                        value={form.uraian}
                        onChange={(e) => setForm({ ...form, uraian: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-slate-700">
                          Penerima / Toko / Rekanan
                        </label>
                        {form.penerima.trim() &&
                          onQuickAddRekanan &&
                          !masterRekanan.some(
                            (r) => r.nama.toLowerCase() === form.penerima.trim().toLowerCase()
                          ) && (
                            <button
                              type="button"
                              onClick={() => {
                                onQuickAddRekanan({
                                  id: `rek_${Date.now()}`,
                                  nama: form.penerima.trim(),
                                  alamat: form.alamatPenerima,
                                  npwp: form.npwpPenerima,
                                  bank: form.bankPenerima,
                                  rekening: form.rekeningPenerima,
                                });
                                setRekananSavedMsg('Tersimpan ke Master Rekanan');
                                setTimeout(() => setRekananSavedMsg(''), 2500);
                              }}
                              className="text-[11px] font-semibold text-teal-700 hover:underline"
                            >
                              + Simpan ke Master Rekanan
                            </button>
                          )}
                      </div>
                      {masterRekanan.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            const found = masterRekanan.find((r) => r.id === e.target.value);
                            if (found) {
                              setForm({
                                ...form,
                                penerima: found.nama,
                                alamatPenerima: found.alamat ?? form.alamatPenerima,
                                npwpPenerima: found.npwp ?? form.npwpPenerima,
                                bankPenerima: found.bank ?? form.bankPenerima,
                                rekeningPenerima: found.rekening ?? form.rekeningPenerima,
                              });
                            }
                          }}
                          className="w-full px-3 py-1.5 mb-2 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-700"
                        >
                          <option value="" disabled>
                            -- Pilih langsung dari Master Rekanan / Toko --
                          </option>
                          {masterRekanan.map((rek) => (
                            <option key={rek.id} value={rek.id}>
                              {rek.nama}
                              {rek.alamat ? ` (${rek.alamat})` : ''}
                            </option>
                          ))}
                        </select>
                      )}
                      <input
                        type="text"
                        required
                        placeholder="Contoh: CV Mitra Edukasi / Bendahara"
                        value={form.penerima}
                        onChange={(e) => setForm({ ...form, penerima: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      {rekananSavedMsg && (
                        <span className="text-[11px] font-semibold text-emerald-700 mt-1 block">
                          {rekananSavedMsg}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Detail Rekanan untuk Kwitansi (NPWP, Alamat, Bank, No. Rekening) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        NPWP Penerima (Opsional)
                      </label>
                      <input
                        type="text"
                        placeholder="00.000.000.0-000.000"
                        value={form.npwpPenerima ?? ''}
                        onChange={(e) => setForm({ ...form, npwpPenerima: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Alamat Penerima (Opsional)
                      </label>
                      <input
                        type="text"
                        placeholder="Alamat toko / rekanan"
                        value={form.alamatPenerima ?? ''}
                        onChange={(e) => setForm({ ...form, alamatPenerima: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Nama Bank Penerima (Opsional)
                      </label>
                      <input
                        type="text"
                        placeholder="Contoh: Bank BRI / BPD"
                        value={form.bankPenerima ?? ''}
                        onChange={(e) => setForm({ ...form, bankPenerima: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        No. Rekening Penerima (Opsional)
                      </label>
                      <input
                        type="text"
                        placeholder="No. rekening bank"
                        value={form.rekeningPenerima ?? ''}
                        onChange={(e) => setForm({ ...form, rekeningPenerima: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nilai Bruto (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={form.totalBruto}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          const totals = recalcTotals(form.items, form.pajak, val);
                          setForm({ ...form, ...totals });
                        }}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums font-bold border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Metode Pembayaran
                      </label>
                      <select
                        value={form.metodeBayar}
                        onChange={(e) =>
                          setForm({ ...form, metodeBayar: e.target.value as 'Tunai' | 'Non-Tunai' })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="Non-Tunai">Non-Tunai (Transfer/CMS/SIPLah)</option>
                        <option value="Tunai">Tunai</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        No. Bukti Bank / Referensi (Opsional)
                      </label>
                      <input
                        type="text"
                        placeholder="Opsional"
                        value={form.noBuktiLain ?? ''}
                        onChange={(e) => setForm({ ...form, noBuktiLain: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  {rkasBudgetStatus && (
                    <div
                      className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                        rkasBudgetStatus.isOverPagu
                          ? 'bg-rose-50 border-rose-300 text-rose-950'
                          : 'bg-teal-50/70 border-teal-200 text-teal-950'
                      }`}
                    >
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          rkasBudgetStatus.isOverPagu ? 'text-rose-600' : 'text-teal-700'
                        }`}
                      />
                      <div className="space-y-0.5">
                        <div className="font-bold">
                          {rkasBudgetStatus.isOverPagu
                            ? `Peringatan Pagu RKAS Terlampaui (${rkasBudgetStatus.rkas.kodeKegiatan})`
                            : `Pos RKAS Terkait: ${rkasBudgetStatus.rkas.uraian}`}
                        </div>
                        <div className="font-mono tabular-nums text-[11px]">
                          Pagu: {formatRupiah(rkasBudgetStatus.rkas.totalAnggaran)} · Sisa sebelum transaksi:{' '}
                          {formatRupiah(rkasBudgetStatus.sisaSebelum)} ·{' '}
                          {rkasBudgetStatus.isOverPagu ? (
                            <strong className="text-rose-700">
                              Melebihi sisa pagu sebesar {formatRupiah(Math.abs(rkasBudgetStatus.sisaSetelah))}
                            </strong>
                          ) : (
                            <span>Sisa setelah transaksi: {formatRupiah(rkasBudgetStatus.sisaSetelah)}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Tax Section (for Belanja) */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Calculator className="w-4 h-4 text-teal-700" />
                        <span className="text-sm font-bold text-slate-800">
                          Pengaturan Pajak Pembelian / Jasa
                        </span>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.pajak.kenaPajak}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            const nextPajak = checked
                              ? {
                                  ...form.pajak,
                                  kenaPajak: true,
                                  jenisPajak:
                                    form.pajak.jenisPajak === 'Tanpa Pajak'
                                      ? 'Kena Pajak'
                                      : form.pajak.jenisPajak,
                                }
                              : createEmptyPajak();
                            const totals = recalcTotals(form.items, nextPajak, form.totalBruto);
                            setForm({ ...form, ...totals });
                          }}
                          className="rounded border-slate-300 text-teal-700"
                        />
                        Transaksi Ini Membutuhkan Pajak
                      </label>
                    </div>

                    {form.pajak.kenaPajak && (
                      <>
                        <div className="flex flex-wrap gap-1.5">
                          <span className="text-xs text-slate-500 self-center mr-1">Hitung Cepat:</span>
                          {(
                            [
                              { id: 'ppn11', label: 'PPN (11%)' },
                              { id: 'ppn11_pph22', label: 'PPN 11% + PPh 22 (1,5%)' },
                              { id: 'pph21_5', label: 'PPh 21 (5%)' },
                              { id: 'pph21_6', label: 'PPh 21 (6%)' },
                              { id: 'pph21_15', label: 'PPh 21 (15%)' },
                              { id: 'pph23_2', label: 'PPh 23 (2%)' },
                              { id: 'pph23_4', label: 'PPh 23 (4%)' },
                              { id: 'pb1_10', label: 'Pajak Daerah (10%)' },
                            ] as { id: TaxPresetKey; label: string }[]
                          ).map((btn) => (
                            <button
                              key={btn.id}
                              type="button"
                              onClick={() => handleApplyTaxPreset(btn.id)}
                              className="px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 hover:border-teal-500 hover:text-teal-800 rounded-md transition-colors whitespace-nowrap"
                            >
                              {btn.label}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                          {[
                            { key: 'ppn', label: 'PPN' },
                            { key: 'pph21', label: 'PPh 21' },
                            { key: 'pph22', label: 'PPh 22' },
                            { key: 'pph23', label: 'PPh 23' },
                            { key: 'pajakDaerah', label: 'Pajak Daerah' },
                          ].map((field) => (
                            <div key={field.key}>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                {field.label}
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={
                                  form.pajak[
                                    field.key as 'ppn' | 'pph21' | 'pph22' | 'pph23' | 'pajakDaerah'
                                  ]
                                }
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  const nextPajak = { ...form.pajak, [field.key]: val };
                                  const totals = recalcTotals(form.items, nextPajak, form.totalBruto);
                                  setForm({ ...form, ...totals });
                                }}
                                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                              />
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 text-xs">
                          <div className="flex items-center gap-4">
                            <span>
                              Total Pajak:{' '}
                              <strong className="font-mono tabular-nums text-rose-700">
                                {formatRupiah(form.pajak.totalPajak)}
                              </strong>
                            </span>
                            <span>
                              Dibayar ke Rekanan (Netto):{' '}
                              <strong className="font-mono tabular-nums text-emerald-700">
                                {formatRupiah(form.totalNetto)}
                              </strong>
                            </span>
                          </div>
                          <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={form.pajak.sudahDisetor}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  pajak: { ...form.pajak, sudahDisetor: e.target.checked },
                                })
                              }
                              className="rounded border-slate-300 text-emerald-600"
                            />
                            Pajak Sudah Disetor (NTPN)
                          </label>
                        </div>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'barang' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">Daftar Barang / Rincian Pesanan</h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBulkPaste(!showBulkPaste)}
                    className="px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg transition-colors"
                  >
                    Tempel Banyak Item (Copy-Paste Excel)
                  </button>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Baris
                  </button>
                </div>
              </div>

              {showBulkPaste && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                  <p className="text-xs font-semibold text-amber-900">
                    Tempel data dari Excel (4 kolom: Nama Barang [Tab/Koma] Volume [Tab/Koma] Satuan [Tab/Koma] Harga Satuan):
                  </p>
                  <textarea
                    rows={5}
                    value={bulkPasteText}
                    onChange={(e) => setBulkPasteText(e.target.value)}
                    placeholder={`Kertas HVS A4\t10\tRim\t52000\nTinta Hitam\t5\tBotol\t95000\nSpidol Hitam\t24\tBuah\t9500`}
                    className="w-full p-2.5 text-xs font-mono bg-white border border-amber-300 rounded-lg"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowBulkPaste(false)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      Tutup
                    </button>
                    <button
                      type="button"
                      onClick={handleBulkPasteImport}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg"
                    >
                      Tambahkan ke Daftar Barang
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2 px-2.5 text-center w-10">No</th>
                      <th className="py-2 px-2.5 text-left">Nama Barang / Uraian</th>
                      <th className="py-2 px-2.5 text-right w-20">Vol</th>
                      <th className="py-2 px-2.5 text-left w-24">Satuan</th>
                      <th className="py-2 px-2.5 text-right w-32">Harga Satuan</th>
                      <th className="py-2 px-2.5 text-right w-32">Jumlah</th>
                      <th className="py-2 px-2.5 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {form.items.map((it, idx) => (
                      <tr key={it.id}>
                        <td className="py-2 px-2.5 text-center font-mono text-slate-500">{idx + 1}</td>
                        <td className="py-2 px-2.5">
                          <input
                            type="text"
                            placeholder="Nama barang / jasa"
                            value={it.namaBarang}
                            onChange={(e) => handleItemChange(idx, { namaBarang: e.target.value })}
                            className="w-full px-2 py-1 border border-slate-200 rounded"
                          />
                        </td>
                        <td className="py-2 px-2.5">
                          <input
                            type="number"
                            min={1}
                            value={it.volume}
                            onChange={(e) => handleItemChange(idx, { volume: Number(e.target.value) || 0 })}
                            className="w-full text-right font-mono tabular-nums px-2 py-1 border border-slate-200 rounded"
                          />
                        </td>
                        <td className="py-2 px-2.5">
                          <input
                            type="text"
                            value={it.satuan}
                            onChange={(e) => handleItemChange(idx, { satuan: e.target.value })}
                            className="w-full px-2 py-1 border border-slate-200 rounded"
                          />
                        </td>
                        <td className="py-2 px-2.5">
                          <input
                            type="number"
                            min={0}
                            value={it.hargaSatuan}
                            onChange={(e) => handleItemChange(idx, { hargaSatuan: Number(e.target.value) || 0 })}
                            className="w-full text-right font-mono tabular-nums px-2 py-1 border border-slate-200 rounded"
                          />
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-800">
                          {formatRupiah(it.jumlah)}
                        </td>
                        <td className="py-2 px-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              const next = form.items.filter((_, i) => i !== idx);
                              const totals = recalcTotals(next);
                              setForm({ ...form, items: next, ...totals });
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t border-slate-200 font-semibold">
                    <tr>
                      <td colSpan={5} className="py-2.5 px-3 text-right text-slate-700">
                        Total Rincian ({form.items.length} item)
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-teal-800">
                        {formatRupiah(form.items.reduce((acc, x) => acc + x.jumlah, 0))}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'peserta' &&
            (() => {
              const honorList = form.peserta.filter(isHonorRecipient);
              const hadirOnlyList = form.peserta.filter((p) => !isHonorRecipient(p));
              const sumHonorBruto = honorList.reduce((acc, p) => acc + (p.bruto ?? 0), 0);
              const sumHonorPph = honorList.reduce((acc, p) => acc + (p.pph21 ?? 0), 0);
              const sumHonorNetto = honorList.reduce((acc, p) => acc + (p.netto ?? 0), 0);

              return (
                <div className="space-y-6">
                  {/* Master Pegawai Picker (Shared for Honor or Daftar Hadir) */}
                  {pickerTarget && (
                    <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-teal-950">
                          {pickerTarget === 'honor'
                            ? 'Pilih Nama untuk Dimasukkan ke Penerima Honorarium:'
                            : 'Pilih Nama untuk Dimasukkan ke Daftar Hadir (Tanpa Honor):'}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const allMap: Record<string, boolean> = {};
                              masterPegawai.forEach((m) => {
                                allMap[m.id] = true;
                              });
                              setPickedPegawaiIds(allMap);
                            }}
                            className="text-xs font-semibold text-teal-800 hover:underline"
                          >
                            Pilih Semua
                          </button>
                          <button
                            type="button"
                            onClick={() => setPickedPegawaiIds({})}
                            className="text-xs text-slate-600 hover:underline"
                          >
                            Kosongkan
                          </button>
                        </div>
                      </div>

                      {masterPegawai.length === 0 ? (
                        <p className="text-xs text-slate-600">
                          Belum ada nama tersimpan. Tambahkan di menu Profil Kop &amp; Tahun → Master Daftar Hadir.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                          {masterPegawai.map((peg) => {
                            const checked = !!pickedPegawaiIds[peg.id];
                            return (
                              <label
                                key={peg.id}
                                className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                                  checked ? 'bg-white border-teal-500' : 'bg-white/70 border-slate-200'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    setPickedPegawaiIds((prev) => ({
                                      ...prev,
                                      [peg.id]: e.target.checked,
                                    }))
                                  }
                                  className="mt-0.5 rounded border-slate-300 text-teal-700"
                                />
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 truncate">{peg.nama}</div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {peg.jabatan}
                                    {peg.instansi ? ` · ${peg.instansi}` : ''}
                                  </div>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPickerTarget(null);
                            setPickedPegawaiIds({});
                          }}
                          className="px-3 py-1.5 text-xs text-slate-600"
                        >
                          Tutup
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const selected = masterPegawai.filter((m) => pickedPegawaiIds[m.id]);
                            if (selected.length === 0) return;
                            const isHonorPick = pickerTarget === 'honor';
                            const existingNames = new Set(form.peserta.map((p) => p.nama.toLowerCase()));
                            const additions: PesertaItem[] = selected
                              .filter((m) => !existingNames.has(m.nama.toLowerCase()))
                              .map((m, idx) => ({
                                id: `pes_m_${Date.now()}_${idx}`,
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
                            setForm((prev) => ({ ...prev, peserta: [...prev.peserta, ...additions] }));
                            setPickedPegawaiIds({});
                            setPickerTarget(null);
                          }}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                        >
                          {pickerTarget === 'honor'
                            ? 'Masukkan ke Penerima Honor'
                            : 'Masukkan ke Daftar Hadir'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* BAGIAN 1: PENERIMA HONORARIUM */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-teal-700" />
                        <h3 className="text-sm font-bold text-slate-900">
                          1. Penerima Honorarium ({honorList.length})
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPickedPegawaiIds({});
                            setPickerTarget(pickerTarget === 'honor' ? null : 'honor');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg whitespace-nowrap"
                        >
                          <Users className="w-3.5 h-3.5" />
                          Pilih dari Master
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddPeserta(true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Tambah Penerima Honor
                        </button>
                      </div>
                    </div>

                    {honorList.length === 0 ? (
                      <div className="py-5 px-4 text-center border border-dashed border-slate-200 rounded-lg bg-slate-50 text-xs text-slate-500">
                        Belum ada penerima honor. Klik <strong>Tambah Penerima Honor</strong> jika transaksi ini membayar honor narasumber/panitia.
                      </div>
                    ) : (
                      <>
                        <div className="overflow-x-auto border border-slate-200 rounded-xl">
                          <table className="w-full text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                              <tr>
                                <th className="py-2 px-2 text-center w-8">No</th>
                                <th className="py-2 px-2 text-left">Nama Penerima Honor</th>
                                <th className="py-2 px-2 text-left">Jabatan / Peran</th>
                                <th className="py-2 px-2 text-right w-16">Vol/JP</th>
                                <th className="py-2 px-2 text-right w-24">Nominal</th>
                                <th className="py-2 px-2 text-right w-22">PPh 21</th>
                                <th className="py-2 px-2 text-right w-24">Terima Bersih</th>
                                <th className="py-2 px-2 text-center w-16" title="Centang agar nama ini juga muncul di Daftar Hadir">
                                  Daftar Hadir
                                </th>
                                <th className="py-2 px-2 w-16 text-center">Aksi</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {honorList.map((p, idx) => {
                                const alreadyInMaster = masterPegawai.some(
                                  (m) => m.nama.toLowerCase() === p.nama.trim().toLowerCase()
                                );
                                return (
                                  <tr key={p.id}>
                                    <td className="py-2 px-2 text-center font-mono">{idx + 1}</td>
                                    <td className="py-2 px-2">
                                      <input
                                        type="text"
                                        placeholder="Nama & gelar"
                                        value={p.nama}
                                        onChange={(e) =>
                                          handlePesertaChangeById(p.id, { nama: e.target.value })
                                        }
                                        className="w-full px-2 py-1 border border-slate-200 rounded"
                                      />
                                    </td>
                                    <td className="py-2 px-2">
                                      <input
                                        type="text"
                                        placeholder="Narasumber / Panitia"
                                        value={p.jabatan}
                                        onChange={(e) =>
                                          handlePesertaChangeById(p.id, { jabatan: e.target.value })
                                        }
                                        className="w-full px-2 py-1 border border-slate-200 rounded"
                                      />
                                    </td>
                                    <td className="py-2 px-2">
                                      <input
                                        type="number"
                                        min={1}
                                        value={p.jumlahJamHari ?? 1}
                                        onChange={(e) =>
                                          handlePesertaChangeById(p.id, {
                                            jumlahJamHari: Number(e.target.value) || 1,
                                          })
                                        }
                                        className="w-full text-right font-mono tabular-nums px-2 py-1 border border-slate-200 rounded"
                                      />
                                    </td>
                                    <td className="py-2 px-2">
                                      <input
                                        type="number"
                                        min={0}
                                        value={p.tarif ?? 0}
                                        onChange={(e) =>
                                          handlePesertaChangeById(p.id, {
                                            tarif: Number(e.target.value) || 0,
                                          })
                                        }
                                        className="w-full text-right font-mono tabular-nums px-2 py-1 border border-slate-200 rounded"
                                      />
                                    </td>
                                    <td className="py-2 px-2">
                                      <input
                                        type="number"
                                        min={0}
                                        value={p.pph21 ?? 0}
                                        onChange={(e) =>
                                          handlePesertaChangeById(p.id, {
                                            pph21: Number(e.target.value) || 0,
                                          })
                                        }
                                        className="w-full text-right font-mono tabular-nums px-2 py-1 border border-slate-200 rounded"
                                      />
                                    </td>
                                    <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold">
                                      {formatRupiah(p.netto ?? 0)}
                                    </td>
                                    <td className="py-2 px-2 text-center">
                                      <input
                                        type="checkbox"
                                        checked={p.tampilDiDaftarHadir !== false}
                                        onChange={(e) =>
                                          handlePesertaChangeById(p.id, {
                                            tampilDiDaftarHadir: e.target.checked,
                                          })
                                        }
                                        className="rounded border-slate-300 text-teal-700"
                                      />
                                    </td>
                                    <td className="py-2 px-2 text-center whitespace-nowrap">
                                      {p.nama.trim() && !alreadyInMaster && onQuickAddPegawai && (
                                        <button
                                          type="button"
                                          title="Simpan ke Master Nama"
                                          onClick={() =>
                                            onQuickAddPegawai({
                                              id: `peg_${Date.now()}`,
                                              nama: p.nama.trim(),
                                              jabatan: p.jabatan || 'Narasumber',
                                              nipGolongan: p.nipGolongan,
                                              instansi: p.instansi || schoolProfile.namaSekolah,
                                            })
                                          }
                                          className="px-1.5 py-0.5 mr-1 text-[10px] font-semibold text-teal-700 bg-teal-50 rounded hover:bg-teal-100"
                                        >
                                          +Master
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setForm({
                                            ...form,
                                            peserta: form.peserta.filter((item) => item.id !== p.id),
                                          })
                                        }
                                        className="p-1 text-slate-400 hover:text-rose-600"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                          <div className="flex flex-wrap items-center gap-4 text-slate-600">
                            <span>
                              Bruto Honor:{' '}
                              <strong className="font-mono tabular-nums text-slate-900">
                                {formatRupiah(sumHonorBruto)}
                              </strong>
                            </span>
                            <span>
                              PPh 21:{' '}
                              <strong className="font-mono tabular-nums text-rose-700">
                                {formatRupiah(sumHonorPph)}
                              </strong>
                            </span>
                            <span>
                              Terima Bersih:{' '}
                              <strong className="font-mono tabular-nums text-emerald-700">
                                {formatRupiah(sumHonorNetto)}
                              </strong>
                            </span>
                          </div>
                          {sumHonorBruto > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextPajak = {
                                  ...form.pajak,
                                  kenaPajak: sumHonorPph > 0 || form.pajak.kenaPajak,
                                  jenisPajak:
                                    sumHonorPph > 0 ? 'PPh Pasal 21 Honorarium' : form.pajak.jenisPajak,
                                  pph21: sumHonorPph,
                                };
                                const totals = recalcTotals(form.items, nextPajak, sumHonorBruto);
                                setForm((prev) => ({ ...prev, ...totals }));
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors"
                            >
                              Sinkronkan Total Honor ke Bruto &amp; PPh 21
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {/* BAGIAN 2: DAFTAR HADIR PESERTA KEGIATAN (TANPA HONOR) */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-slate-700" />
                        <h3 className="text-sm font-bold text-slate-900">
                          2. Daftar Hadir Peserta Kegiatan — Tanpa Honor ({hadirOnlyList.length})
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPickedPegawaiIds({});
                            setPickerTarget(pickerTarget === 'hadir' ? null : 'hadir');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-300 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                        >
                          <Users className="w-3.5 h-3.5" />
                          Pilih dari Master
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddPeserta(false)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-lg whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Tambah Peserta Hadir
                        </button>
                      </div>
                    </div>

                    {hadirOnlyList.length === 0 ? (
                      <div className="py-5 px-4 text-center border border-dashed border-slate-200 rounded-lg bg-slate-50 text-xs text-slate-500">
                        Belum ada peserta non-honor. Nama di bagian ini hanya dicetak di <strong>Daftar Hadir</strong> dan tidak masuk ke tanda terima honor.
                      </div>
                    ) : (
                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <tr>
                              <th className="py-2 px-2 text-center w-8">No</th>
                              <th className="py-2 px-2 text-left">Nama Lengkap</th>
                              <th className="py-2 px-2 text-left">Jabatan / Unsur</th>
                              <th className="py-2 px-2 text-left">Instansi / Sekolah</th>
                              <th className="py-2 px-2 w-24 text-center">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {hadirOnlyList.map((p, idx) => {
                              const alreadyInMaster = masterPegawai.some(
                                (m) => m.nama.toLowerCase() === p.nama.trim().toLowerCase()
                              );
                              return (
                                <tr key={p.id}>
                                  <td className="py-2 px-2 text-center font-mono">{idx + 1}</td>
                                  <td className="py-2 px-2">
                                    <input
                                      type="text"
                                      placeholder="Nama & gelar"
                                      value={p.nama}
                                      onChange={(e) =>
                                        handlePesertaChangeById(p.id, { nama: e.target.value })
                                      }
                                      className="w-full px-2 py-1 border border-slate-200 rounded"
                                    />
                                  </td>
                                  <td className="py-2 px-2">
                                    <input
                                      type="text"
                                      placeholder="Guru / Komite / Wali Murid"
                                      value={p.jabatan}
                                      onChange={(e) =>
                                        handlePesertaChangeById(p.id, { jabatan: e.target.value })
                                      }
                                      className="w-full px-2 py-1 border border-slate-200 rounded"
                                    />
                                  </td>
                                  <td className="py-2 px-2">
                                    <input
                                      type="text"
                                      placeholder={schoolProfile.namaSekolah}
                                      value={p.instansi ?? ''}
                                      onChange={(e) =>
                                        handlePesertaChangeById(p.id, { instansi: e.target.value })
                                      }
                                      className="w-full px-2 py-1 border border-slate-200 rounded"
                                    />
                                  </td>
                                  <td className="py-2 px-2 text-center whitespace-nowrap">
                                    {p.nama.trim() && !alreadyInMaster && onQuickAddPegawai && (
                                      <button
                                        type="button"
                                        title="Simpan ke Master Nama"
                                        onClick={() =>
                                          onQuickAddPegawai({
                                            id: `peg_${Date.now()}`,
                                            nama: p.nama.trim(),
                                            jabatan: p.jabatan || 'Peserta',
                                            nipGolongan: p.nipGolongan,
                                            instansi: p.instansi || schoolProfile.namaSekolah,
                                          })
                                        }
                                        className="px-1.5 py-0.5 mr-1 text-[10px] font-semibold text-teal-700 bg-teal-50 rounded hover:bg-teal-100"
                                      >
                                        +Master
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      title="Pindahkan ke Penerima Honor"
                                      onClick={() =>
                                        handlePesertaChangeById(p.id, {
                                          terimaHonor: true,
                                          tampilDiDaftarHadir: true,
                                        })
                                      }
                                      className="px-1.5 py-0.5 mr-1 text-[10px] font-semibold text-slate-700 bg-slate-100 rounded hover:bg-slate-200"
                                    >
                                      +Honor
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setForm({
                                          ...form,
                                          peserta: form.peserta.filter((item) => item.id !== p.id),
                                        })
                                      }
                                      className="p-1 text-slate-400 hover:text-rose-600"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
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
            })()}

          {activeTab === 'lampiran' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Pilih Dokumen SPJ yang Akan Dicetak</h3>

              <div className="flex flex-wrap gap-2">
                <span className="text-xs font-semibold text-slate-500 self-center">Pilihan Cepat:</span>
                {[
                  { id: 'kwitansi_only', label: 'Kwitansi Saja' },
                  { id: 'bhp', label: 'Lampiran BHP' },
                  { id: 'konsumsi', label: 'Lampiran Konsumsi' },
                  { id: 'narasumber', label: 'Lampiran Narasumber' },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        selectedLampiran: createEmptyLampiran(preset.id as LampiranPresetKey),
                      })
                    }
                    className="px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {LAMPIRAN_OPTIONS.map((opt) => {
                  const checked = form.selectedLampiran[opt.key];
                  return (
                    <label
                      key={opt.key}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-teal-50/70 border-teal-500'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            selectedLampiran: {
                              ...form.selectedLampiran,
                              [opt.key]: e.target.checked,
                            },
                          })
                        }
                        className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                          <span>{opt.label}</span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {opt.hasKop ? 'Kop Sekolah · ' : ''}
                          {opt.description}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-t border-slate-200 bg-slate-50">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span>
              {isBelanja ? 'Netto:' : 'Nominal:'}{' '}
              <strong className="font-mono tabular-nums text-slate-900 text-sm">
                {formatRupiah(isBelanja ? form.totalNetto : form.totalBruto)}
              </strong>
            </span>
            {rkasBudgetStatus?.isOverPagu && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                Melebihi Pagu RKAS ({formatRupiah(Math.abs(rkasBudgetStatus.sisaSetelah))})
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isPeriodLocked}
              onClick={handleSubmit}
              className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
            >
              Simpan Transaksi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
