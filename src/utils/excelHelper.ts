import * as XLSX from 'xlsx';
import {
  BarangItem,
  BkuTransaction,
  JenisTransaksi,
  MasterPegawai,
  PajakInfo,
  RkasItem,
  SumberDanaType,
} from '../types/bos';
import {
  BULAN_NAMES,
  createEmptyLampiran,
  createEmptyPajak,
  createEmptySpjDetails,
  generateNextBpuNumber,
  generateNextSpjNumbers,
  getMonthAndSemester,
} from './formatters';

function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

function normalizeSumberDana(val: unknown): { sumberDana: SumberDanaType; custom?: string } {
  const s = String(val ?? '').trim().toLowerCase();
  if (!s || s.includes('reguler')) return { sumberDana: 'Reguler' };
  if (s.includes('silpa')) return { sumberDana: 'SiLPA Kinerja' };
  if (s.includes('kinerja')) return { sumberDana: 'Kinerja' };
  return { sumberDana: 'Lainnya', custom: String(val ?? '').trim() };
}

function normalizeJenisTransaksi(val: unknown, uraian = ''): JenisTransaksi {
  const s = `${String(val ?? '')} ${uraian}`.toLowerCase();
  if (s.includes('tarik tunai') || s.includes('pengambilan tunai')) return 'Tarik Tunai';
  if (s.includes('setor tunai') || s.includes('penyetoran tunai')) return 'Setor Tunai';
  if (s.includes('terima') || s.includes('penerimaan') || s.includes('salur') || s.includes('transfer masuk')) {
    return 'Penerimaan';
  }
  return 'Belanja';
}

function parseExcelDate(val: unknown, fallbackYear: number): string {
  if (typeof val === 'number' && val > 25000 && val < 70000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${parsed.y}-${m}-${d}`;
    }
  }
  const str = String(val ?? '').trim();
  if (!str) return `${fallbackYear}-01-15`;
  // YYYY-MM-DD
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(str)) {
    const [y, m, d] = str.split('-');
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const d = dmy[1].padStart(2, '0');
    const m = dmy[2].padStart(2, '0');
    const y = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${y}-${m}-${d}`;
  }
  return `${fallbackYear}-01-15`;
}

function toNum(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const cleaned = String(val ?? '')
    .replace(/Rp/gi, '')
    .replace(/\s+/g, '')
    .replace(/\.(?=\d{3}(\D|$))/g, '')
    .replace(',', '.');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function downloadBkuTemplateExcel(tahun: number): void {
  const panduan = [
    {
      Bagian: '1. Cara Mengisi Pesanan Barang Banyak (10+ Item)',
      Penjelasan:
        'Untuk 1 transaksi/BPU yang memiliki 10, 20, atau lebih barang: isi Kode_Kelompok atau No_BPU yang SAMA pada setiap baris barang, ATAU cukup isi Tanggal, Jenis_Transaksi, dan No_BPU pada baris pertama saja lalu kosongkan kolom header tersebut pada baris barang ke-2 s.d. ke-20+. Sistem otomatis menggabungkan seluruh baris barang menjadi 1 transaksi SPJ.',
    },
    {
      Bagian: '2. Tarik Tunai & Setor Tunai',
      Penjelasan:
        'Untuk jenis transaksi Tarik Tunai atau Setor Tunai, kolom No_BPU boleh dikosongkan (tidak memerlukan nomor BPU).',
    },
    {
      Bagian: '3. Pajak (Kena Pajak / Tidak)',
      Penjelasan:
        'Isi kolom Kena_Pajak dengan "Ya" atau "Tidak". Jika Ya, isi nominal pada kolom PPN, PPh21, PPh22, PPh23, atau Pajak_Daerah sesuai bukti setor pajak.',
    },
    {
      Bagian: '4. Sumber Dana',
      Penjelasan: 'Gunakan pilihan: Reguler, Kinerja, SiLPA Kinerja, atau nama sumber dana Lainnya.',
    },
  ];

  const sampleAtkItems = [
    ['Kertas HVS A4 70gr', 15, 'Rim', 52000],
    ['Kertas HVS F4 70gr', 10, 'Rim', 56000],
    ['Tinta Printer Hitam Original', 6, 'Botol', 95000],
    ['Tinta Printer Warna (C/M/Y)', 6, 'Botol', 98000],
    ['Spidol Boardmarker Hitam', 24, 'Buah', 9500],
    ['Spidol Boardmarker Biru', 12, 'Buah', 9500],
    ['Penghapus Papan Tulis Magnetik', 8, 'Buah', 15000],
    ['Map Snelhecter Plastik', 40, 'Buah', 3500],
    ['Ordner Folio Tebal', 10, 'Buah', 28000],
    ['Isi Staples No. 10 & No. 3', 20, 'Pak', 5500],
    ['Lakban Bening & Hitam 2 Inch', 12, 'Roll', 18000],
    ['Amplop Dinas Kabinet Putih', 5, 'Pak', 24000],
  ];

  const bkuRows: Record<string, string | number>[] = sampleAtkItems.map((it, idx) => ({
    Kode_Kelompok: 'TRX-01',
    Tanggal: idx === 0 ? `${tahun}-02-10` : '',
    Jenis_Transaksi: idx === 0 ? 'Belanja' : '',
    No_BPU: idx === 0 ? `BPU-001/${tahun}` : '',
    Sumber_Dana: idx === 0 ? 'Reguler' : '',
    Kode_Kegiatan: idx === 0 ? '03.02.01' : '',
    Kode_Rekening: idx === 0 ? '5.1.02.01.01.0024' : '',
    Uraian_Transaksi: idx === 0 ? 'Belanja Alat Tulis Kantor (ATK) Semester 1' : '',
    Penerima_Toko: idx === 0 ? 'CV Mitra Edukasi Nusantara' : '',
    Metode_Bayar: idx === 0 ? 'Non-Tunai' : '',
    Nama_Barang: String(it[0]),
    Volume: Number(it[1]),
    Satuan: String(it[2]),
    Harga_Satuan: Number(it[3]),
    Kena_Pajak: idx === 0 ? 'Ya' : '',
    PPN: idx === 0 ? 316739 : 0,
    PPh21: 0,
    PPh22: idx === 0 ? 43192 : 0,
    PPh23: 0,
    Pajak_Daerah: 0,
  }));

  bkuRows.push({
    Kode_Kelompok: 'TRX-02',
    Tanggal: `${tahun}-02-12`,
    Jenis_Transaksi: 'Tarik Tunai',
    No_BPU: '',
    Sumber_Dana: 'Reguler',
    Kode_Kegiatan: '',
    Kode_Rekening: '',
    Uraian_Transaksi: 'Tarik Tunai Kas Bank BOS untuk Operasional Tunai',
    Penerima_Toko: 'Bendahara BOS',
    Metode_Bayar: 'Tunai',
    Nama_Barang: 'Penarikan Tunai Bank ke Kas Tunai',
    Volume: 1,
    Satuan: 'Transaksi',
    Harga_Satuan: 5000000,
    Kena_Pajak: 'Tidak',
    PPN: 0,
    PPh21: 0,
    PPh22: 0,
    PPh23: 0,
    Pajak_Daerah: 0,
  });

  bkuRows.push({
    Kode_Kelompok: 'TRX-03',
    Tanggal: `${tahun}-02-18`,
    Jenis_Transaksi: 'Belanja',
    No_BPU: `BPU-002/${tahun}`,
    Sumber_Dana: 'Reguler',
    Kode_Kegiatan: '06.05.01',
    Kode_Rekening: '5.1.02.02.01.0003',
    Uraian_Transaksi: 'Honorarium Narasumber Workshop Kurikulum',
    Penerima_Toko: 'Drs. Hendra Wijaya, M.Pd',
    Metode_Bayar: 'Non-Tunai',
    Nama_Barang: 'Honorarium Narasumber (4 JP)',
    Volume: 4,
    Satuan: 'Jam',
    Harga_Satuan: 300000,
    Kena_Pajak: 'Ya',
    PPN: 0,
    PPh21: 60000,
    PPh22: 0,
    PPh23: 0,
    Pajak_Daerah: 0,
  });

  bkuRows.push({
    Kode_Kelompok: 'TRX-04',
    Tanggal: `${tahun}-02-26`,
    Jenis_Transaksi: 'Setor Tunai',
    No_BPU: '',
    Sumber_Dana: 'Reguler',
    Kode_Kegiatan: '',
    Kode_Rekening: '',
    Uraian_Transaksi: 'Setor Tunai Kelebihan Kas ke Rekening Bank BOS',
    Penerima_Toko: 'Rekening Bank BOS Sekolah',
    Metode_Bayar: 'Tunai',
    Nama_Barang: 'Penyetoran Tunai ke Bank',
    Volume: 1,
    Satuan: 'Transaksi',
    Harga_Satuan: 500000,
    Kena_Pajak: 'Tidak',
    PPN: 0,
    PPh21: 0,
    PPh22: 0,
    PPh23: 0,
    Pajak_Daerah: 0,
  });

  const wb = XLSX.utils.book_new();
  const wsBku = XLSX.utils.json_to_sheet(bkuRows);
  wsBku['!cols'] = [
    { wch: 14 },
    { wch: 13 },
    { wch: 15 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    { wch: 20 },
    { wch: 36 },
    { wch: 26 },
    { wch: 12 },
    { wch: 30 },
    { wch: 8 },
    { wch: 10 },
    { wch: 14 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 12 },
  ];

  const wsPanduan = XLSX.utils.json_to_sheet(panduan);
  wsPanduan['!cols'] = [{ wch: 38 }, { wch: 95 }];

  XLSX.utils.book_append_sheet(wb, wsBku, 'BKU_Import');
  XLSX.utils.book_append_sheet(wb, wsPanduan, 'Panduan_Pengisian');
  XLSX.writeFile(wb, `Template_Import_BKU_BOS_${tahun}.xlsx`);
}

export async function parseBkuExcelFile(
  file: File,
  tahunAktif: number,
  alamatSekolah = '',
  existingTransactions: BkuTransaction[] = []
): Promise<{ transactions: BkuTransaction[]; warnings: string[]; rawRowCount: number }> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const preferredSheet =
    wb.SheetNames.find((n) => n.toLowerCase().includes('bku')) ?? wb.SheetNames[0];
  const sheet = wb.Sheets[preferredSheet];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const warnings: string[] = [];
  if (rawRows.length === 0) {
    return { transactions: [], warnings: ['File Excel kosong atau tidak memiliki baris data.'], rawRowCount: 0 };
  }

  const getCol = (row: Record<string, unknown>, candidates: string[]): unknown => {
    const keys = Object.keys(row);
    for (const c of candidates) {
      const found = keys.find((k) => k.trim().toLowerCase() === c.toLowerCase());
      if (found !== undefined && row[found] !== '') return row[found];
    }
    for (const c of candidates) {
      const found = keys.find((k) => k.trim().toLowerCase().includes(c.toLowerCase()));
      if (found !== undefined && row[found] !== '') return row[found];
    }
    return '';
  };

  const grouped: Map<string, BkuTransaction> = new Map();
  const batchSoFar: BkuTransaction[] = [...existingTransactions];
  let lastGroupKey = '';
  let autoIdx = 1;

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i];
    const kodeKelompok = String(getCol(row, ['Kode_Kelompok', 'Kode Kelompok', 'ID_Transaksi', 'Kelompok'])).trim();
    const rawTanggal = getCol(row, ['Tanggal', 'Tgl']);
    const rawNoBpu = String(getCol(row, ['No_BPU', 'No. BPU', 'No BPU', 'No_Bukti', 'No. Bukti', 'Nomor Bukti'])).trim();
    const rawJenis = getCol(row, ['Jenis_Transaksi', 'Jenis Transaksi', 'Jenis']);
    const rawUraian = String(getCol(row, ['Uraian_Transaksi', 'Uraian Transaksi', 'Uraian', 'Kegiatan'])).trim();
    const rawNamaBarang = String(
      getCol(row, ['Nama_Barang', 'Nama Barang', 'Item', 'Rincian', 'Barang', 'Deskripsi'])
    ).trim();

    // Skip truly blank separator rows
    if (!kodeKelompok && !rawTanggal && !rawNoBpu && !rawUraian && !rawNamaBarang) {
      continue;
    }

    const isContinuationRow =
      (!rawTanggal && !rawUraian && !rawJenis && !!lastGroupKey) ||
      (!!kodeKelompok && grouped.has(kodeKelompok)) ||
      (!!rawNoBpu && grouped.has(`BPU:${rawNoBpu}`));

    let groupKey = '';
    if (kodeKelompok && grouped.has(kodeKelompok)) {
      groupKey = kodeKelompok;
    } else if (rawNoBpu && grouped.has(`BPU:${rawNoBpu}`)) {
      groupKey = `BPU:${rawNoBpu}`;
    } else if (isContinuationRow && lastGroupKey && grouped.has(lastGroupKey)) {
      groupKey = lastGroupKey;
    } else {
      groupKey = kodeKelompok || (rawNoBpu ? `BPU:${rawNoBpu}` : `AUTO:${autoIdx++}`);
    }

    const volume = Math.max(1, toNum(getCol(row, ['Volume', 'Vol', 'Qty', 'Jumlah_Unit'])) || 1);
    const satuan = String(getCol(row, ['Satuan', 'Unit']) || 'Unit').trim();
    const hargaSatuan = toNum(getCol(row, ['Harga_Satuan', 'Harga Satuan', 'Harga', 'Nominal', 'Pengeluaran', 'Penerimaan']));
    const explicitJumlah = toNum(getCol(row, ['Jumlah', 'Total', 'SubTotal', 'Nilai']));
    const itemTotal = explicitJumlah > 0 ? explicitJumlah : volume * hargaSatuan;
    const itemHarga = hargaSatuan > 0 ? hargaSatuan : Math.round(itemTotal / volume);

    const itemObj: BarangItem = {
      id: uid('itm'),
      namaBarang: rawNamaBarang || rawUraian || 'Item Belanja BOS',
      volume,
      satuan,
      hargaSatuan: itemHarga,
      jumlah: itemTotal,
      kondisi: 'Baik / Sesuai',
    };

    const ppn = toNum(getCol(row, ['PPN']));
    const pph21 = toNum(getCol(row, ['PPh21', 'PPh 21']));
    const pph22 = toNum(getCol(row, ['PPh22', 'PPh 22']));
    const pph23 = toNum(getCol(row, ['PPh23', 'PPh 23']));
    const pajakDaerah = toNum(getCol(row, ['Pajak_Daerah', 'Pajak Daerah', 'PB1']));
    const rowTaxSum = ppn + pph21 + pph22 + pph23 + pajakDaerah;

    if (grouped.has(groupKey)) {
      const existing = grouped.get(groupKey)!;
      existing.items.push(itemObj);
      existing.totalBruto += itemObj.jumlah;
      if (rowTaxSum > 0) {
        existing.pajak.kenaPajak = true;
        existing.pajak.ppn += ppn;
        existing.pajak.pph21 += pph21;
        existing.pajak.pph22 += pph22;
        existing.pajak.pph23 += pph23;
        existing.pajak.pajakDaerah += pajakDaerah;
        existing.pajak.totalPajak += rowTaxSum;
      }
      existing.totalNetto = Math.max(0, existing.totalBruto - existing.pajak.totalPajak);
      lastGroupKey = groupKey;
    } else {
      const tanggal = parseExcelDate(rawTanggal, tahunAktif);
      const { bulan, semester } = getMonthAndSemester(tanggal);
      const trxYear = Number(tanggal.slice(0, 4)) || tahunAktif;
      const jenisTransaksi = normalizeJenisTransaksi(rawJenis, rawUraian);
      const autoNoBpu =
        jenisTransaksi === 'Belanja' && !rawNoBpu
          ? generateNextBpuNumber(batchSoFar, trxYear)
          : '';
      const noBpu =
        jenisTransaksi === 'Tarik Tunai' || jenisTransaksi === 'Setor Tunai' || jenisTransaksi === 'Penerimaan'
          ? ''
          : rawNoBpu || autoNoBpu;

      const { sumberDana, custom } = normalizeSumberDana(getCol(row, ['Sumber_Dana', 'Sumber Dana', 'Dana']));
      const kenaPajakRaw = String(getCol(row, ['Kena_Pajak', 'Kena Pajak', 'Pajak'])).trim().toLowerCase();
      const kenaPajak = rowTaxSum > 0 || kenaPajakRaw === 'ya' || kenaPajakRaw === 'true' || kenaPajakRaw === '1';

      const jenisPajakParts: string[] = [];
      if (ppn > 0) jenisPajakParts.push('PPN');
      if (pph21 > 0) jenisPajakParts.push('PPh 21');
      if (pph22 > 0) jenisPajakParts.push('PPh 22');
      if (pph23 > 0) jenisPajakParts.push('PPh 23');
      if (pajakDaerah > 0) jenisPajakParts.push('Pajak Daerah');

      const pajak: PajakInfo = kenaPajak
        ? {
            kenaPajak: true,
            jenisPajak: jenisPajakParts.join(' + ') || 'Pajak Pembelian',
            ppn,
            pph21,
            pph22,
            pph23,
            pajakDaerah,
            totalPajak: rowTaxSum,
            sudahDisetor: false,
          }
        : createEmptyPajak();

      const uraianFinal = rawUraian || itemObj.namaBarang;
      const preset =
        jenisTransaksi === 'Belanja'
          ? uraianFinal.toLowerCase().includes('honor') || uraianFinal.toLowerCase().includes('narasumber')
            ? 'narasumber'
            : uraianFinal.toLowerCase().includes('konsumsi') || uraianFinal.toLowerCase().includes('makan')
              ? 'konsumsi'
              : 'bhp'
          : 'none';

      const baseSpj = createEmptySpjDetails(tanggal, uraianFinal, alamatSekolah);
      const nextNumbers =
        jenisTransaksi === 'Belanja'
          ? generateNextSpjNumbers(batchSoFar, trxYear)
          : {};

      const trx: BkuTransaction = {
        id: uid('trx'),
        tahunAnggaran: trxYear,
        tanggal,
        bulan,
        semester,
        jenisTransaksi,
        noBpu,
        sumberDana,
        sumberDanaCustom: custom,
        kodeKegiatan: String(getCol(row, ['Kode_Kegiatan', 'Kode Kegiatan'])).trim(),
        kodeRekening: String(getCol(row, ['Kode_Rekening', 'Kode Rekening'])).trim(),
        uraian: uraianFinal,
        penerima: String(getCol(row, ['Penerima_Toko', 'Penerima', 'Toko', 'Penyedia', 'Rekanan']) || '-').trim(),
        metodeBayar: String(getCol(row, ['Metode_Bayar', 'Metode Bayar', 'Pembayaran'])).toLowerCase().includes('tunai') &&
          !String(getCol(row, ['Metode_Bayar', 'Metode Bayar', 'Pembayaran'])).toLowerCase().includes('non')
          ? 'Tunai'
          : 'Non-Tunai',
        totalBruto: itemObj.jumlah,
        pajak,
        totalNetto: Math.max(0, itemObj.jumlah - pajak.totalPajak),
        items: jenisTransaksi === 'Belanja' ? [itemObj] : [],
        peserta: [],
        selectedLampiran: createEmptyLampiran(preset),
        spjDetails: { ...baseSpj, ...nextNumbers },
        createdAt: new Date().toISOString(),
      };

      if (jenisTransaksi === 'Belanja' && !rawNoBpu && autoNoBpu) {
        warnings.push(
          `Baris ${i + 2} ("${uraianFinal}") tidak memiliki No. BPU — sistem otomatis mengisi ${autoNoBpu}.`
        );
      }

      grouped.set(groupKey, trx);
      batchSoFar.push(trx);
      lastGroupKey = groupKey;
    }
  }

  return {
    transactions: Array.from(grouped.values()),
    warnings,
    rawRowCount: rawRows.length,
  };
}

export function downloadRkasTemplateExcel(tahun: number): void {
  const rows = [
    {
      Kode_Kegiatan: '03.02.01',
      Nama_Kegiatan: 'Pengembangan Perpustakaan dan Pengadaan Buku',
      Kode_Rekening: '5.1.02.01.01.0024',
      Uraian_RKAS: 'Belanja Alat Tulis Kantor & Bahan Habis Pakai',
      Sumber_Dana: 'Reguler',
      Tahap_1: 12500000,
      Tahap_2: 12500000,
    },
    {
      Kode_Kegiatan: '06.05.01',
      Nama_Kegiatan: 'Peningkatan Kompetensi Guru & Tenaga Kependidikan',
      Kode_Rekening: '5.1.02.02.01.0003',
      Uraian_RKAS: 'Honorarium Narasumber & Konsumsi Workshop Kurikulum',
      Sumber_Dana: 'Kinerja',
      Tahap_1: 8000000,
      Tahap_2: 6000000,
    },
    {
      Kode_Kegiatan: '05.08.02',
      Nama_Kegiatan: 'Pemeliharaan Sarana dan Prasarana Sekolah',
      Kode_Rekening: '5.1.02.03.02.0036',
      Uraian_RKAS: 'Pemeliharaan Ruang Kelas dan Perangkat TIK',
      Sumber_Dana: 'SiLPA Kinerja',
      Tahap_1: 7500000,
      Tahap_2: 0,
    },
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 15 },
    { wch: 42 },
    { wch: 22 },
    { wch: 42 },
    { wch: 16 },
    { wch: 15 },
    { wch: 15 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'RKAS_Import');
  XLSX.writeFile(wb, `Template_Import_RKAS_BOS_${tahun}.xlsx`);
}

export async function parseRkasExcelFile(
  file: File,
  overrideSumberDana?: SumberDanaType | 'auto'
): Promise<RkasItem[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const getCol = (row: Record<string, unknown>, candidates: string[]): unknown => {
    const keys = Object.keys(row);
    for (const c of candidates) {
      const found = keys.find((k) => k.trim().toLowerCase() === c.toLowerCase());
      if (found !== undefined && row[found] !== '') return row[found];
    }
    for (const c of candidates) {
      const found = keys.find((k) => k.trim().toLowerCase().includes(c.toLowerCase()));
      if (found !== undefined && row[found] !== '') return row[found];
    }
    return '';
  };

  return rows
    .filter((r) => Object.values(r).some((v) => String(v).trim() !== ''))
    .map((row) => {
      const tahap1 = toNum(getCol(row, ['Tahap_1', 'Tahap 1', 'Semester 1', 'Semester_1']));
      const tahap2 = toNum(getCol(row, ['Tahap_2', 'Tahap 2', 'Semester 2', 'Semester_2']));
      const totalExplicit = toNum(getCol(row, ['Total_Anggaran', 'Total Anggaran', 'Jumlah', 'Pagu']));
      const totalAnggaran = totalExplicit > 0 ? totalExplicit : tahap1 + tahap2;
      const finalT1 = tahap1 === 0 && tahap2 === 0 && totalAnggaran > 0 ? Math.round(totalAnggaran / 2) : tahap1;
      const finalT2 = tahap1 === 0 && tahap2 === 0 && totalAnggaran > 0 ? totalAnggaran - finalT1 : tahap2;
      const detected = normalizeSumberDana(getCol(row, ['Sumber_Dana', 'Sumber Dana', 'Dana']));
      const sumberDana =
        overrideSumberDana && overrideSumberDana !== 'auto'
          ? overrideSumberDana
          : detected.sumberDana;

      return {
        id: uid('rkas'),
        kodeKegiatan: String(getCol(row, ['Kode_Kegiatan', 'Kode Kegiatan', 'Kode']) || '-').trim(),
        namaKegiatan: String(getCol(row, ['Nama_Kegiatan', 'Nama Kegiatan', 'Kegiatan']) || 'Kegiatan BOS').trim(),
        kodeRekening: String(getCol(row, ['Kode_Rekening', 'Kode Rekening', 'Rekening']) || '-').trim(),
        uraian: String(getCol(row, ['Uraian_RKAS', 'Uraian RKAS', 'Uraian', 'Komponen']) || '-').trim(),
        sumberDana,
        tahap1: finalT1,
        tahap2: finalT2,
        totalAnggaran,
      };
    });
}

export function exportBkuToExcel(
  transactions: BkuTransaction[],
  rkasItems: RkasItem[],
  tahun: number,
  periodLabel: string
): void {
  const bkuRows = transactions.map((t, idx) => ({
    No: idx + 1,
    Tanggal: t.tanggal,
    Bulan: BULAN_NAMES[(t.bulan || 1) - 1] ?? '-',
    Semester: `Semester ${t.semester}`,
    Jenis_Transaksi: t.jenisTransaksi,
    No_BPU: t.jenisTransaksi === 'Tarik Tunai' || t.jenisTransaksi === 'Setor Tunai' ? '-' : t.noBpu || '-',
    Sumber_Dana: t.sumberDana === 'Lainnya' && t.sumberDanaCustom ? t.sumberDanaCustom : t.sumberDana,
    Kode_Kegiatan: t.kodeKegiatan || '-',
    Kode_Rekening: t.kodeRekening || '-',
    Uraian: t.uraian,
    Jumlah_Item: t.items.length,
    Penerima_Penyedia: t.penerima,
    Nilai_Bruto: t.totalBruto,
    PPN: t.pajak.ppn,
    PPh21: t.pajak.pph21,
    PPh22: t.pajak.pph22,
    PPh23: t.pajak.pph23,
    Pajak_Daerah: t.pajak.pajakDaerah,
    Total_Pajak: t.pajak.totalPajak,
    Nilai_Netto: t.totalNetto,
    Metode_Bayar: t.metodeBayar,
  }));

  const rkasRows = rkasItems.map((r, idx) => ({
    No: idx + 1,
    Kode_Kegiatan: r.kodeKegiatan,
    Nama_Kegiatan: r.namaKegiatan,
    Kode_Rekening: r.kodeRekening,
    Uraian: r.uraian,
    Sumber_Dana: r.sumberDana,
    Tahap_1: r.tahap1,
    Tahap_2: r.tahap2,
    Total_Pagu: r.totalAnggaran,
  }));

  const wb = XLSX.utils.book_new();
  const wsBku = XLSX.utils.json_to_sheet(bkuRows);
  wsBku['!cols'] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 14 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    { wch: 20 },
    { wch: 36 },
    { wch: 11 },
    { wch: 24 },
    { wch: 15 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 14 },
    { wch: 15 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsBku, 'BKU_Realisasi');

  const pajakDaerahRows = transactions
    .filter((t) => t.jenisTransaksi === 'Belanja' && t.pajak.kenaPajak && (t.pajak.pajakDaerah || 0) > 0)
    .map((t, idx) => ({
      No: idx + 1,
      Tanggal: t.tanggal,
      No_BPU: t.noBpu || '-',
      Uraian: t.uraian,
      Rekanan: t.penerima,
      Sumber_Dana: t.sumberDana === 'Lainnya' && t.sumberDanaCustom ? t.sumberDanaCustom : t.sumberDana,
      Nilai_Bruto: t.totalBruto,
      Pajak_Daerah: t.pajak.pajakDaerah,
      Status_Setor: t.pajak.sudahDisetor ? 'Sudah Disetor' : 'Belum Disetor',
      NTPN: t.pajak.ntpn || '-',
    }));
  if (pajakDaerahRows.length > 0) {
    const wsPajakDaerah = XLSX.utils.json_to_sheet(pajakDaerahRows);
    wsPajakDaerah['!cols'] = [
      { wch: 5 },
      { wch: 12 },
      { wch: 16 },
      { wch: 36 },
      { wch: 24 },
      { wch: 14 },
      { wch: 15 },
      { wch: 15 },
      { wch: 16 },
      { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(wb, wsPajakDaerah, 'Rekap_Pajak_Daerah');
  }

  if (rkasRows.length > 0) {
    const wsRkas = XLSX.utils.json_to_sheet(rkasRows);
    XLSX.utils.book_append_sheet(wb, wsRkas, 'RKAS');
  }
  XLSX.writeFile(wb, `Laporan_BKU_BOS_${tahun}_${periodLabel.replace(/\s+/g, '_')}.xlsx`);
}

export function downloadPegawaiTemplateExcel(namaSekolah = 'SD/SMP Negeri'): void {
  const rows = [
    {
      Nama_Lengkap: 'Siti Rahayu, S.Pd.',
      Jabatan: 'Guru Kelas',
      NIP_Golongan: '19850412 201001 2 015 / III.c',
      Instansi: namaSekolah,
    },
    {
      Nama_Lengkap: 'Agus Pratama, S.Pd.',
      Jabatan: 'Guru Mata Pelajaran',
      NIP_Golongan: '-',
      Instansi: namaSekolah,
    },
    {
      Nama_Lengkap: 'Drs. Hendra Wijaya, M.Pd.',
      Jabatan: 'Narasumber',
      NIP_Golongan: '19720819 199802 1 003 / IV.a',
      Instansi: 'Dinas Pendidikan',
    },
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 30 }, { wch: 24 }, { wch: 30 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Daftar_Hadir_Master');
  XLSX.writeFile(wb, 'Template_Master_Daftar_Hadir.xlsx');
}

export async function parsePegawaiExcelFile(
  file: File,
  defaultInstansi = ''
): Promise<MasterPegawai[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const getCol = (row: Record<string, unknown>, candidates: string[]): unknown => {
    const keys = Object.keys(row);
    for (const c of candidates) {
      const found = keys.find((k) => k.trim().toLowerCase() === c.toLowerCase());
      if (found !== undefined && row[found] !== '') return row[found];
    }
    for (const c of candidates) {
      const found = keys.find((k) => k.trim().toLowerCase().includes(c.toLowerCase()));
      if (found !== undefined && row[found] !== '') return row[found];
    }
    return '';
  };

  return rows
    .map((row) => {
      const nama = String(
        getCol(row, ['Nama_Lengkap', 'Nama Lengkap', 'Nama_Pegawai', 'Nama Pegawai', 'Nama'])
      ).trim();
      const jabatan = String(getCol(row, ['Jabatan', 'Peran', 'Tugas']) || 'Guru / Staf').trim();
      const nipGolongan = String(
        getCol(row, ['NIP_Golongan', 'NIP/Golongan', 'NIP / Golongan', 'NIP', 'Golongan'])
      ).trim();
      const instansi = String(
        getCol(row, ['Instansi', 'Sekolah', 'Unit_Kerja', 'Unit Kerja']) || defaultInstansi
      ).trim();
      return {
        id: uid('peg'),
        nama,
        jabatan,
        nipGolongan,
        instansi,
      };
    })
    .filter((p) => p.nama !== '');
}
