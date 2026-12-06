import {
  BkuTransaction,
  LampiranKey,
  PajakInfo,
  PesertaItem,
  RkasItem,
  SchoolProfile,
  SpjDetails,
} from '../types/bos';

export const BULAN_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const HARI_NAMES = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export function formatRupiah(amount: number): string {
  const num = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatAngka(amount: number): string {
  const num = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('id-ID').format(num);
}

export function formatTanggalIndonesia(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!year || monthIdx < 0 || monthIdx > 11 || !day) return isoDate;
  return `${day} ${BULAN_NAMES[monthIdx]} ${year}`;
}

export function getNamaHari(isoDate: string): string {
  if (!isoDate) return '';
  const dt = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return '';
  return HARI_NAMES[dt.getDay()] ?? '';
}

export function getMonthAndSemester(isoDate: string): { bulan: number; semester: 1 | 2 } {
  const parts = isoDate.split('-');
  const month = parts.length === 3 ? Number(parts[1]) : 1;
  const safeMonth = month >= 1 && month <= 12 ? month : 1;
  return {
    bulan: safeMonth,
    semester: safeMonth <= 6 ? 1 : 2,
  };
}

function terbilangSegment(n: number): string {
  const satuan = [
    '',
    'Satu',
    'Dua',
    'Tiga',
    'Empat',
    'Lima',
    'Enam',
    'Tujuh',
    'Delapan',
    'Sembilan',
    'Sepuluh',
    'Sebelas',
  ];

  const num = Math.floor(n);
  if (num < 12) return satuan[num];
  if (num < 20) return `${terbilangSegment(num - 10)} Belas`;
  if (num < 100) {
    const puluh = Math.floor(num / 10);
    const sisa = num % 10;
    return `${terbilangSegment(puluh)} Puluh${sisa > 0 ? ` ${terbilangSegment(sisa)}` : ''}`;
  }
  if (num < 200) {
    const sisa = num - 100;
    return `Seratus${sisa > 0 ? ` ${terbilangSegment(sisa)}` : ''}`;
  }
  if (num < 1000) {
    const ratus = Math.floor(num / 100);
    const sisa = num % 100;
    return `${terbilangSegment(ratus)} Ratus${sisa > 0 ? ` ${terbilangSegment(sisa)}` : ''}`;
  }
  if (num < 2000) {
    const sisa = num - 1000;
    return `Seribu${sisa > 0 ? ` ${terbilangSegment(sisa)}` : ''}`;
  }
  if (num < 1_000_000) {
    const ribu = Math.floor(num / 1000);
    const sisa = num % 1000;
    return `${terbilangSegment(ribu)} Ribu${sisa > 0 ? ` ${terbilangSegment(sisa)}` : ''}`;
  }
  if (num < 1_000_000_000) {
    const juta = Math.floor(num / 1_000_000);
    const sisa = num % 1_000_000;
    return `${terbilangSegment(juta)} Juta${sisa > 0 ? ` ${terbilangSegment(sisa)}` : ''}`;
  }
  if (num < 1_000_000_000_000) {
    const milyar = Math.floor(num / 1_000_000_000);
    const sisa = num % 1_000_000_000;
    return `${terbilangSegment(milyar)} Miliar${sisa > 0 ? ` ${terbilangSegment(sisa)}` : ''}`;
  }
  const triliun = Math.floor(num / 1_000_000_000_000);
  const sisa = num % 1_000_000_000_000;
  return `${terbilangSegment(triliun)} Triliun${sisa > 0 ? ` ${terbilangSegment(sisa)}` : ''}`;
}

export function terbilangRupiah(amount: number): string {
  const num = Math.abs(Math.round(amount));
  if (num === 0) return 'Nol Rupiah';
  return `${terbilangSegment(num).replace(/\s+/g, ' ').trim()} Rupiah`;
}

export type LampiranPresetKey =
  | 'kwitansi_only'
  | 'bhp'
  | 'konsumsi'
  | 'narasumber'
  | 'none';

export function createEmptyLampiran(
  preset: LampiranPresetKey = 'kwitansi_only'
): Record<LampiranKey, boolean> {
  const base: Record<LampiranKey, boolean> = {
    kwitansi: false,
    suratPesanan: false,
    bapb: false,
    suratTugas: false,
    undangan: false,
    daftarHadir: false,
    tandaTerimaHonor: false,
    laporan: false,
  };
  if (preset === 'kwitansi_only') {
    base.kwitansi = true;
  } else if (preset === 'bhp') {
    base.kwitansi = true;
    base.suratPesanan = true;
    base.bapb = true;
  } else if (preset === 'konsumsi') {
    base.kwitansi = true;
    base.suratPesanan = true;
    base.bapb = true;
    base.undangan = true;
    base.suratTugas = true;
    base.daftarHadir = true;
    base.laporan = true;
  } else if (preset === 'narasumber') {
    base.kwitansi = true;
    base.tandaTerimaHonor = true;
    base.daftarHadir = true;
  }
  return base;
}

export function createEmptySpjDetails(tanggal: string, uraian: string, alamatSekolah = ''): SpjDetails {
  const safeDate = tanggal || new Date().toISOString().slice(0, 10);
  const year = safeDate.slice(0, 4) || String(new Date().getFullYear());
  const dayName = getNamaHari(safeDate);
  const formattedDate = formatTanggalIndonesia(safeDate);

  return {
    nomorSuratPesanan: `027/   /SP-BOS/${year}`,
    tanggalPesanan: safeDate,
    batasPengiriman: safeDate,
    alamatPengiriman: alamatSekolah,
    nomorBapb: `027/   /BAPB-BOS/${year}`,
    tanggalBapb: safeDate,
    nomorSuratTugas: `800/   /ST-BOS/${year}`,
    tanggalSuratTugas: safeDate,
    dasarTugas: 'Program Kerja dan RKAS Sekolah Tahun Anggaran ' + year,
    tujuanTugas: uraian || 'Melaksanakan kegiatan operasional sekolah sesuai RKAS',
    tempatTugas: 'Lingkungan Sekolah / Tempat Kegiatan',
    tanggalPelaksanaanTugas: formattedDate,
    nomorUndangan: `005/   /UND-BOS/${year}`,
    tanggalUndangan: safeDate,
    hariTanggalAcara: `${dayName}, ${formattedDate}`,
    waktuAcara: '08.30 WIB s.d. Selesai',
    tempatAcara: 'Ruang Rapat Sekolah',
    agendaAcara: uraian || 'Rapat Koordinasi Pelaksanaan Program BOS',
    sifatUndangan: 'Penting',
    judulLaporan: `Laporan Pelaksanaan ${uraian || 'Kegiatan Dana BOS'}`,
    latarBelakang: '',
    tujuanLaporan: '',
    pelaksanaanLaporan: '',
    hasilLaporan: '',
    penutupLaporan: '',
  };
}

function pad3(n: number): string {
  return String(Math.max(1, n)).padStart(3, '0');
}

function extractBpuSequence(noBpu: string): number {
  const cleaned = String(noBpu || '').trim();
  if (!cleaned) return 0;
  const matchBeforeSlash = cleaned.match(/(\d+)\s*\//);
  if (matchBeforeSlash) return parseInt(matchBeforeSlash[1], 10) || 0;
  const matchDigits = cleaned.match(/(\d+)/);
  return matchDigits ? parseInt(matchDigits[1], 10) || 0 : 0;
}

function extractLetterSequence(docNo: string): number {
  const cleaned = String(docNo || '').trim();
  if (!cleaned) return 0;
  const slashMatch = cleaned.match(/^[^/]*\/\s*(\d+)\s*\//);
  if (slashMatch) return parseInt(slashMatch[1], 10) || 0;
  return 0;
}

export function generateNextBpuNumber(
  transactions: Array<{ tahunAnggaran: number; noBpu?: string }>,
  tahun: number,
  offset = 0
): string {
  const yearTrx = transactions.filter((t) => t.tahunAnggaran === tahun);
  let maxSeq = 0;
  for (const t of yearTrx) {
    const seq = extractBpuSequence(t.noBpu || '');
    if (seq > maxSeq) maxSeq = seq;
  }
  return `BPU-${pad3(maxSeq + 1 + offset)}/${tahun}`;
}

export function generateNextSpjNumbers(
  transactions: Array<{
    tahunAnggaran: number;
    jenisTransaksi: string;
    spjDetails?: Partial<SpjDetails>;
  }>,
  tahun: number,
  offset = 0
): Pick<
  SpjDetails,
  'nomorSuratPesanan' | 'nomorBapb' | 'nomorSuratTugas' | 'nomorUndangan'
> {
  const yearBelanja = transactions.filter(
    (t) => t.tahunAnggaran === tahun && t.jenisTransaksi === 'Belanja'
  );
  let maxSp = 0;
  let maxBapb = 0;
  let maxSt = 0;
  let maxUnd = 0;

  for (const t of yearBelanja) {
    const d = t.spjDetails;
    if (!d) continue;
    maxSp = Math.max(maxSp, extractLetterSequence(d.nomorSuratPesanan || ''));
    maxBapb = Math.max(maxBapb, extractLetterSequence(d.nomorBapb || ''));
    maxSt = Math.max(maxSt, extractLetterSequence(d.nomorSuratTugas || ''));
    maxUnd = Math.max(maxUnd, extractLetterSequence(d.nomorUndangan || ''));
  }

  return {
    nomorSuratPesanan: `027/${pad3(maxSp + 1 + offset)}/SP-BOS/${tahun}`,
    nomorBapb: `027/${pad3(maxBapb + 1 + offset)}/BAPB-BOS/${tahun}`,
    nomorSuratTugas: `800/${pad3(maxSt + 1 + offset)}/ST-BOS/${tahun}`,
    nomorUndangan: `005/${pad3(maxUnd + 1 + offset)}/UND-BOS/${tahun}`,
  };
}

export function createEmptyPajak(): PajakInfo {
  return {
    kenaPajak: false,
    jenisPajak: 'Tanpa Pajak',
    ppn: 0,
    pph21: 0,
    pph22: 0,
    pph23: 0,
    pajakDaerah: 0,
    totalPajak: 0,
    sudahDisetor: false,
    ntpn: '',
  };
}

export type TaxPresetKey =
  | 'none'
  | 'ppn11'
  | 'ppn11_pph22'
  | 'pph21_5'
  | 'pph21_6'
  | 'pph21_15'
  | 'pph23_2'
  | 'pph23_4'
  | 'pb1_10';

export function isHonorRecipient(p: PesertaItem): boolean {
  if (p.terimaHonor !== undefined) return p.terimaHonor;
  return (p.bruto ?? 0) > 0 || (p.tarif ?? 0) > 0;
}

export function isAttendanceParticipant(p: PesertaItem): boolean {
  return p.tampilDiDaftarHadir !== false;
}

export function isHonorPaymentTransaction(
  trx: Pick<BkuTransaction, 'uraian' | 'peserta' | 'selectedLampiran'>,
  lampiranOverride?: Record<LampiranKey, boolean>
): boolean {
  const effective = lampiranOverride ?? trx.selectedLampiran;
  return (
    Boolean(effective.tandaTerimaHonor) ||
    trx.peserta.some((p) => isHonorRecipient(p)) ||
    /\bhonor/i.test(trx.uraian)
  );
}

export function calculateTaxFromPreset(bruto: number, preset: TaxPresetKey): PajakInfo {
  const b = Math.max(0, Math.round(bruto));
  if (preset === 'none' || b === 0) {
    return createEmptyPajak();
  }
  const dpp11 = Math.round((b * 100) / 111);
  if (preset === 'ppn11') {
    const ppn = Math.round(dpp11 * 0.11);
    return {
      kenaPajak: true,
      jenisPajak: 'PPN 11%',
      ppn,
      pph21: 0,
      pph22: 0,
      pph23: 0,
      pajakDaerah: 0,
      totalPajak: ppn,
      sudahDisetor: false,
    };
  }
  if (preset === 'ppn11_pph22') {
    const ppn = Math.round(dpp11 * 0.11);
    const pph22 = Math.round(dpp11 * 0.015);
    return {
      kenaPajak: true,
      jenisPajak: 'PPN 11% + PPh 22 (1,5%)',
      ppn,
      pph21: 0,
      pph22,
      pph23: 0,
      pajakDaerah: 0,
      totalPajak: ppn + pph22,
      sudahDisetor: false,
    };
  }
  if (preset === 'pph21_5') {
    const pph21 = Math.round(b * 0.05);
    return {
      kenaPajak: true,
      jenisPajak: 'PPh Pasal 21 (5%)',
      ppn: 0,
      pph21,
      pph22: 0,
      pph23: 0,
      pajakDaerah: 0,
      totalPajak: pph21,
      sudahDisetor: false,
    };
  }
  if (preset === 'pph21_6') {
    const pph21 = Math.round(b * 0.06);
    return {
      kenaPajak: true,
      jenisPajak: 'PPh Pasal 21 Non-NPWP (6%)',
      ppn: 0,
      pph21,
      pph22: 0,
      pph23: 0,
      pajakDaerah: 0,
      totalPajak: pph21,
      sudahDisetor: false,
    };
  }
  if (preset === 'pph21_15') {
    const pph21 = Math.round(b * 0.15);
    return {
      kenaPajak: true,
      jenisPajak: 'PPh Pasal 21 Gol. IV (15%)',
      ppn: 0,
      pph21,
      pph22: 0,
      pph23: 0,
      pajakDaerah: 0,
      totalPajak: pph21,
      sudahDisetor: false,
    };
  }
  if (preset === 'pph23_2') {
    const pph23 = Math.round(b * 0.02);
    return {
      kenaPajak: true,
      jenisPajak: 'PPh Pasal 23 Jasa (2%)',
      ppn: 0,
      pph21: 0,
      pph22: 0,
      pph23,
      pajakDaerah: 0,
      totalPajak: pph23,
      sudahDisetor: false,
    };
  }
  if (preset === 'pph23_4') {
    const pph23 = Math.round(b * 0.04);
    return {
      kenaPajak: true,
      jenisPajak: 'PPh Pasal 23 Non-NPWP (4%)',
      ppn: 0,
      pph21: 0,
      pph22: 0,
      pph23,
      pajakDaerah: 0,
      totalPajak: pph23,
      sudahDisetor: false,
    };
  }
  const pajakDaerah = Math.round((b * 10) / 110);
  return {
    kenaPajak: true,
    jenisPajak: 'Pajak Daerah (10%)',
    ppn: 0,
    pph21: 0,
    pph22: 0,
    pph23: 0,
    pajakDaerah,
    totalPajak: pajakDaerah,
    sudahDisetor: false,
  };
}

export interface CashBankRowMovement {
  deltaBank: number;
  deltaTunai: number;
  saldoBank: number;
  saldoTunai: number;
  saldoTotal: number;
}

export interface CashBankSummary {
  saldoAwal: number;
  penerimaanPeriod: number;
  belanjaPeriod: number;
  tarikTunaiPeriod: number;
  setorTunaiPeriod: number;
  pajakPeriod: number;
  pajakBelumSetorPeriod: number;
  saldoBankBeforePeriod: number;
  saldoTunaiBeforePeriod: number;
  saldoTotalBeforePeriod: number;
  saldoBankAkhir: number;
  saldoTunaiAkhir: number;
  saldoTotalAkhir: number;
  runningById: Record<string, CashBankRowMovement>;
}

export function computeCashBankBalances(
  transactions: Array<{
    id: string;
    tanggal: string;
    bulan: number;
    semester: 1 | 2;
    jenisTransaksi: 'Belanja' | 'Penerimaan' | 'Tarik Tunai' | 'Setor Tunai';
    totalBruto: number;
    metodeBayar: 'Tunai' | 'Non-Tunai';
    pajak: { kenaPajak: boolean; totalPajak: number; sudahDisetor: boolean };
  }>,
  sumberDanaList: Array<{ saldoAwal: number }>,
  filterSemester: 'all' | 1 | 2 = 'all',
  filterMonth: 'all' | number = 'all'
): CashBankSummary {
  const saldoAwal = sumberDanaList.reduce((acc, s) => acc + (s.saldoAwal || 0), 0);
  const sorted = [...transactions].sort((a, b) => a.tanggal.localeCompare(b.tanggal));

  let bank = saldoAwal;
  let tunai = 0;

  let saldoBankBeforePeriod = saldoAwal;
  let saldoTunaiBeforePeriod = 0;

  const isInSelectedPeriod = (t: { bulan: number; semester: 1 | 2 }) => {
    if (filterMonth !== 'all') return t.bulan === filterMonth;
    if (filterSemester !== 'all') return t.semester === filterSemester;
    return true;
  };

  const isBeforeOrInPeriod = (t: { bulan: number; semester: 1 | 2 }) => {
    if (filterMonth !== 'all') return t.bulan <= filterMonth;
    if (filterSemester !== 'all') return t.semester <= filterSemester;
    return true;
  };

  const isStrictlyBeforePeriod = (t: { bulan: number; semester: 1 | 2 }) => {
    if (filterMonth !== 'all') return t.bulan < filterMonth;
    if (filterSemester === 2) return t.semester === 1;
    return false;
  };

  let penerimaanPeriod = 0;
  let belanjaPeriod = 0;
  let tarikTunaiPeriod = 0;
  let setorTunaiPeriod = 0;
  let pajakPeriod = 0;
  let pajakBelumSetorPeriod = 0;

  let saldoBankAkhir = saldoAwal;
  let saldoTunaiAkhir = 0;

  const runningById: Record<string, CashBankRowMovement> = {};

  for (const t of sorted) {
    const nominal = Math.max(0, t.totalBruto || 0);
    let deltaBank = 0;
    let deltaTunai = 0;

    if (t.jenisTransaksi === 'Penerimaan') {
      // Penerimaan dana BOS menambah saldo bank & total saldo
      deltaBank = nominal;
    } else if (t.jenisTransaksi === 'Tarik Tunai') {
      // Tarik tunai mengurangi saldo bank dan menambah dana tunai
      deltaBank = -nominal;
      deltaTunai = nominal;
    } else if (t.jenisTransaksi === 'Setor Tunai') {
      // Setor tunai mengurangi dana tunai dan menambah saldo bank
      deltaBank = nominal;
      deltaTunai = -nominal;
    } else if (t.jenisTransaksi === 'Belanja') {
      if (t.metodeBayar === 'Tunai') {
        deltaTunai = -nominal;
      } else {
        deltaBank = -nominal;
      }
    }

    bank += deltaBank;
    tunai += deltaTunai;

    runningById[t.id] = {
      deltaBank,
      deltaTunai,
      saldoBank: bank,
      saldoTunai: tunai,
      saldoTotal: bank + tunai,
    };

    if (isStrictlyBeforePeriod(t)) {
      saldoBankBeforePeriod = bank;
      saldoTunaiBeforePeriod = tunai;
    }

    if (isBeforeOrInPeriod(t)) {
      saldoBankAkhir = bank;
      saldoTunaiAkhir = tunai;
    }

    if (isInSelectedPeriod(t)) {
      if (t.jenisTransaksi === 'Penerimaan') penerimaanPeriod += nominal;
      if (t.jenisTransaksi === 'Tarik Tunai') tarikTunaiPeriod += nominal;
      if (t.jenisTransaksi === 'Setor Tunai') setorTunaiPeriod += nominal;
      if (t.jenisTransaksi === 'Belanja') {
        belanjaPeriod += nominal;
        pajakPeriod += t.pajak.totalPajak || 0;
        if (t.pajak.kenaPajak && !t.pajak.sudahDisetor) {
          pajakBelumSetorPeriod += t.pajak.totalPajak || 0;
        }
      }
    }
  }

  return {
    saldoAwal,
    penerimaanPeriod,
    belanjaPeriod,
    tarikTunaiPeriod,
    setorTunaiPeriod,
    pajakPeriod,
    pajakBelumSetorPeriod,
    saldoBankBeforePeriod,
    saldoTunaiBeforePeriod,
    saldoTotalBeforePeriod: saldoBankBeforePeriod + saldoTunaiBeforePeriod,
    saldoBankAkhir,
    saldoTunaiAkhir,
    saldoTotalAkhir: saldoBankAkhir + saldoTunaiAkhir,
    runningById,
  };
}

export interface OfflineLaporanNarasi {
  judulLaporan: string;
  latarBelakang: string;
  tujuanLaporan: string;
  pelaksanaanLaporan: string;
  hasilLaporan: string;
  penutupLaporan: string;
}

export function generateOfflineLaporanNarasi(params: {
  trx: BkuTransaction;
  schoolProfile: SchoolProfile;
  tahun: number;
  rkasItems?: RkasItem[];
  catatanTambahan?: string;
}): OfflineLaporanNarasi {
  const { trx, schoolProfile, tahun, rkasItems = [], catatanTambahan = '' } = params;

  const sumberDanaLabel =
    trx.sumberDana === 'Lainnya' && trx.sumberDanaCustom
      ? trx.sumberDanaCustom
      : `Dana BOS ${trx.sumberDana}`;

  const matchedRkas = rkasItems.find(
    (r) =>
      r.sumberDana === trx.sumberDana &&
      ((trx.kodeKegiatan && trx.kodeKegiatan !== '-' && r.kodeKegiatan === trx.kodeKegiatan) ||
        (trx.kodeRekening && trx.kodeRekening !== '-' && r.kodeRekening === trx.kodeRekening))
  );

  const tanggalPelaksanaan = formatTanggalIndonesia(
    trx.spjDetails.tanggalBapb || trx.tanggal
  );
  const hariPelaksanaan = getNamaHari(trx.spjDetails.tanggalBapb || trx.tanggal);
  const hariDanTanggal = hariPelaksanaan
    ? `${hariPelaksanaan}, ${tanggalPelaksanaan}`
    : tanggalPelaksanaan;

  const lowerUraian = `${trx.uraian} ${matchedRkas?.namaKegiatan ?? ''}`.toLowerCase();
  const isHonor = isHonorPaymentTransaction(trx);
  const isKonsumsi =
    /konsumsi|makan|minum|snack|jamuan|rapat|sosialisasi|workshop|lokakarya|bimtek|pelatihan/i.test(
      lowerUraian
    ) || Boolean(trx.selectedLampiran.undangan || trx.selectedLampiran.daftarHadir);
  const isSarprasPemeliharaan =
    /pemeliharaan|perbaikan|rehab|pengecatan|perawatan|service|servis/i.test(lowerUraian);

  const itemSummary =
    trx.items.length > 0
      ? trx.items
          .slice(0, 6)
          .map((it) => `${it.namaBarang} (${it.volume} ${it.satuan})`)
          .join(', ') + (trx.items.length > 6 ? `, dan ${trx.items.length - 6} item lainnya` : '')
      : '';

  const attendanceList = trx.peserta.filter(isAttendanceParticipant);
  const honorList = trx.peserta.filter(isHonorRecipient);
  const participantCount = attendanceList.length || honorList.length;

  const kegiatanRkasInfo = matchedRkas?.namaKegiatan
    ? ` pada program ${matchedRkas.namaKegiatan}`
    : '';
  const kodeInfo =
    trx.kodeKegiatan && trx.kodeKegiatan !== '-'
      ? ` (Kode Kegiatan ${trx.kodeKegiatan})`
      : '';

  const judulLaporan = `LAPORAN PELAKSANAAN ${trx.uraian.toUpperCase()}`;

  const latarBelakang = isHonor
    ? `Dalam rangka menunjang kelancaran pelaksanaan program kerja ${schoolProfile.namaSekolah}${kegiatanRkasInfo}${kodeInfo}, diperlukan dukungan tenaga pelaksana atau narasumber yang kompeten sesuai Rencana Kegiatan dan Anggaran Sekolah (RKAS) Tahun Anggaran ${tahun} yang bersumber dari ${sumberDanaLabel}.`
    : isKonsumsi
      ? `Untuk mendukung kelancaran koordinasi, rapat kerja, dan peningkatan mutu layanan pendidikan di ${schoolProfile.namaSekolah}${kegiatanRkasInfo}${kodeInfo}, diperlukan penyelenggaraan kegiatan "${trx.uraian}" sebagaimana telah direncanakan dalam RKAS Tahun Anggaran ${tahun} melalui ${sumberDanaLabel}.`
      : isSarprasPemeliharaan
        ? `Guna menjaga kelayakan, keamanan, serta kenyamanan sarana dan prasarana pembelajaran di ${schoolProfile.namaSekolah}${kegiatanRkasInfo}${kodeInfo}, sekolah perlu melaksanakan kegiatan "${trx.uraian}" sesuai RKAS Tahun Anggaran ${tahun} yang dibiayai dari ${sumberDanaLabel}.`
        : `Dalam rangka memenuhi kebutuhan operasional dan mendukung peningkatan mutu layanan pendidikan di ${schoolProfile.namaSekolah}${kegiatanRkasInfo}${kodeInfo}, diperlukan pelaksanaan "${trx.uraian}" sesuai Rencana Kegiatan dan Anggaran Sekolah (RKAS) Tahun Anggaran ${tahun} yang bersumber dari ${sumberDanaLabel}.`;

  const tujuanLaporan = isHonor
    ? `1. Mendukung kelancaran kegiatan ${trx.uraian} melalui keterlibatan pelaksana/narasumber sesuai tugas dan fungsinya.\n2. Merealisasikan pembayaran honorarium secara tertib, transparan, dan sesuai ketentuan perpajakan serta Juknis ${sumberDanaLabel}.`
    : isKonsumsi
      ? `1. Memfasilitasi kelancaran pertemuan/kegiatan ${trx.uraian} di lingkungan ${schoolProfile.namaSekolah}.\n2. Menyediakan kebutuhan kegiatan secara tepat waktu, efisien, dan akuntabel sesuai RKAS Tahun Anggaran ${tahun}.`
      : `1. Memenuhi kebutuhan ${trx.uraian} guna menunjang kelancaran proses pembelajaran dan administrasi sekolah.\n2. Mewujudkan pengelolaan anggaran ${sumberDanaLabel} yang tertib administrasi, efektif, dan dapat dipertanggungjawabkan.`;

  const detailWaktuTempat =
    trx.spjDetails.tempatAcara && isKonsumsi
      ? ` bertempat di ${trx.spjDetails.tempatAcara} pada pukul ${trx.spjDetails.waktuAcara || '08.30 WIB s.d. Selesai'}`
      : '';

  const detailPeserta =
    participantCount > 0
      ? ` Kegiatan ini melibatkan ${participantCount} orang peserta/pelaksana sebagaimana tercantum dalam daftar hadir.`
      : '';

  const detailBarang = itemSummary
    ? ` Adapun rincian pengadaan meliputi: ${itemSummary}.`
    : '';

  const detailCatatan = catatanTambahan.trim()
    ? ` ${catatanTambahan.trim().replace(/\.+$/, '')}.`
    : '';

  const pelaksanaanLaporan = `Kegiatan "${trx.uraian}" dilaksanakan pada hari ${hariDanTanggal}${detailWaktuTempat} dengan mitra penyedia/penerima ${trx.penerima || '-'}.${detailBarang}${detailPeserta} Realisasi anggaran untuk kegiatan ini tercatat pada Nomor BPU ${trx.noBpu || '-'} sebesar ${formatRupiah(trx.totalBruto)} dengan metode pembayaran ${trx.metodeBayar}.${detailCatatan}`;

  const hasilLaporan = isHonor
    ? `Seluruh rangkaian tugas pada kegiatan "${trx.uraian}" telah terlaksana dengan baik sesuai jadwal, dan honorarium telah disalurkan kepada ${honorList.length > 0 ? `${honorList.length} orang penerima` : trx.penerima} disertai pemotongan pajak sesuai peraturan yang berlaku.`
    : isKonsumsi
      ? `Kegiatan "${trx.uraian}" berjalan tertib dan lancar${participantCount > 0 ? ` dengan kehadiran ${participantCount} orang peserta` : ''}, serta seluruh kebutuhan pengadaan telah diterima dalam kondisi baik dan dicatat dalam administrasi sekolah.`
      : `Seluruh barang/jasa untuk kegiatan "${trx.uraian}" telah diterima dan diperiksa dalam kondisi baik serta lengkap oleh pengurus barang sekolah, siap dimanfaatkan untuk menunjang kegiatan pendidikan di ${schoolProfile.namaSekolah}.`;

  const penutupLaporan = `Demikian laporan pelaksanaan dan pertanggungjawaban kegiatan ini disusun dengan sebenar-benarnya sebagai wujud transparansi serta akuntabilitas pengelolaan ${sumberDanaLabel} di ${schoolProfile.namaSekolah} Tahun Anggaran ${tahun}.`;

  return {
    judulLaporan,
    latarBelakang,
    tujuanLaporan,
    pelaksanaanLaporan,
    hasilLaporan,
    penutupLaporan,
  };
}

