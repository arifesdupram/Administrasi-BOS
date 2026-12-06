export type SumberDanaType = 'Reguler' | 'Kinerja' | 'SiLPA Kinerja' | 'Lainnya';

export type JenisTransaksi = 'Belanja' | 'Penerimaan' | 'Tarik Tunai' | 'Setor Tunai';

export type LampiranKey =
  | 'kwitansi'
  | 'suratPesanan'
  | 'bapb'
  | 'suratTugas'
  | 'undangan'
  | 'daftarHadir'
  | 'tandaTerimaHonor'
  | 'laporan';

export interface SchoolProfile {
  kopBaris1: string; // e.g., PEMERINTAH KABUPATEN SLEMAN
  kopBaris2: string; // e.g., DINAS PENDIDIKAN
  unitOrganisasi?: string; // e.g., 1.01.0.00.0.00.01.0000
  namaSekolah: string;
  npsn: string;
  alamat: string;
  kodePos: string;
  telepon: string;
  email: string;
  website: string;
  kabupatenKota: string;
  logoKiri: string; // base64 data URL
  logoKanan: string; // base64 data URL
  kepalaSekolahNama: string;
  kepalaSekolahNip: string;
  bendaharaNama: string;
  bendaharaNip: string;
  pengurusBarangNama: string;
  pengurusBarangNip: string;
}

export interface SumberDanaConfig {
  id: string;
  nama: SumberDanaType;
  labelCustom?: string;
  paguAnggaran: number;
  saldoAwal: number;
}

export interface RkasItem {
  id: string;
  kodeKegiatan: string;
  namaKegiatan: string;
  kodeRekening: string;
  uraian: string;
  sumberDana: SumberDanaType;
  tahap1: number;
  tahap2: number;
  totalAnggaran: number;
  bulanRencana?: number;
}

export interface BarangItem {
  id: string;
  namaBarang: string;
  spesifikasi?: string;
  volume: number;
  satuan: string;
  hargaSatuan: number;
  jumlah: number;
  kondisi?: string;
}

export interface PesertaItem {
  id: string;
  nama: string;
  jabatan: string;
  nipGolongan?: string;
  instansi?: string;
  terimaHonor?: boolean;
  tampilDiDaftarHadir?: boolean;
  jumlahJamHari?: number;
  tarif?: number;
  bruto?: number;
  pph21?: number;
  netto?: number;
}

export interface PajakInfo {
  kenaPajak: boolean;
  jenisPajak: string;
  ppn: number;
  pph21: number;
  pph22: number;
  pph23: number;
  pajakDaerah: number;
  totalPajak: number;
  sudahDisetor: boolean;
  ntpn?: string;
}

export interface SpjDetails {
  nomorSuratPesanan: string;
  tanggalPesanan: string;
  batasPengiriman: string;
  alamatPengiriman: string;
  nomorBapb: string;
  tanggalBapb: string;
  nomorSuratTugas: string;
  tanggalSuratTugas: string;
  dasarTugas: string;
  tujuanTugas: string;
  tempatTugas: string;
  tanggalPelaksanaanTugas: string;
  nomorUndangan: string;
  tanggalUndangan: string;
  hariTanggalAcara: string;
  waktuAcara: string;
  tempatAcara: string;
  agendaAcara: string;
  sifatUndangan: string;
  judulLaporan: string;
  latarBelakang: string;
  tujuanLaporan: string;
  pelaksanaanLaporan: string;
  hasilLaporan: string;
  penutupLaporan: string;
  pelaksanaNama?: string;
  pelaksanaNip?: string;
}

export interface BkuTransaction {
  id: string;
  tahunAnggaran: number;
  tanggal: string; // YYYY-MM-DD
  bulan: number; // 1 - 12
  semester: 1 | 2; // 1 = Jan-Jun, 2 = Jul-Des
  jenisTransaksi: JenisTransaksi;
  noBpu: string; // Wajib untuk Belanja, tidak diperlukan untuk Tarik Tunai & Setor Tunai
  noBuktiLain?: string;
  sumberDana: SumberDanaType;
  sumberDanaCustom?: string;
  kodeKegiatan: string;
  kodeRekening: string;
  uraian: string;
  penerima: string;
  alamatPenerima?: string;
  npwpPenerima?: string;
  bankPenerima?: string;
  rekeningPenerima?: string;
  totalBruto: number;
  pajak: PajakInfo;
  totalNetto: number;
  metodeBayar: 'Tunai' | 'Non-Tunai';
  items: BarangItem[];
  peserta: PesertaItem[];
  selectedLampiran: Record<LampiranKey, boolean>;
  spjDetails: SpjDetails;
  createdAt: string;
}

export interface MasterPegawai {
  id: string;
  nama: string;
  jabatan: string;
  nipGolongan?: string;
  instansi?: string;
}

export interface MasterRekanan {
  id: string;
  nama: string;
  alamat?: string;
  npwp?: string;
  bank?: string;
  rekening?: string;
  telepon?: string;
}

export interface FiscalYearData {
  tahun: number;
  schoolProfile: SchoolProfile;
  sumberDanaList: SumberDanaConfig[];
  masterPegawai?: MasterPegawai[];
  masterRekanan?: MasterRekanan[];
  rkasItems: RkasItem[];
  transactions: BkuTransaction[];
  lockedMonths?: number[];
}

export interface AppWorkspaceState {
  activeYear: number;
  years: Record<number, FiscalYearData>;
}

export const LAMPIRAN_OPTIONS: {
  key: LampiranKey;
  label: string;
  hasKop: boolean;
  hasAi?: boolean;
  description: string;
}[] = [
  {
    key: 'kwitansi',
    label: 'Kwitansi BOS',
    hasKop: false,
    description: 'Bukti pembayaran resmi dengan terbilang otomatis',
  },
  {
    key: 'suratPesanan',
    label: 'Surat Pesanan',
    hasKop: true,
    description: 'Surat pemesanan barang/jasa ke toko/rekanan dengan Kop Sekolah',
  },
  {
    key: 'bapb',
    label: 'Berita Acara Penerimaan Barang',
    hasKop: true,
    description: 'BAPB pemeriksaan dan serah terima barang dengan Kop Sekolah',
  },
  {
    key: 'suratTugas',
    label: 'Surat Tugas',
    hasKop: true,
    description: 'Penugasan pegawai/guru/panitia kegiatan dengan Kop Sekolah',
  },
  {
    key: 'undangan',
    label: 'Surat Undangan',
    hasKop: true,
    description: 'Undangan rapat atau pelaksanaan kegiatan dengan Kop Sekolah',
  },
  {
    key: 'daftarHadir',
    label: 'Daftar Hadir',
    hasKop: false,
    description: 'Lembar presensi tanda tangan peserta rapat atau kegiatan',
  },
  {
    key: 'tandaTerimaHonor',
    label: 'Daftar Penerimaan Honorarium',
    hasKop: false,
    description: 'Daftar penerimaan honorarium kegiatan beserta rincian potongan PPh 21',
  },
  {
    key: 'laporan',
    label: 'Laporan Kegiatan',
    hasKop: true,
    hasAi: false,
    description: 'Laporan pertanggungjawaban naratif resmi otomatis tanpa internet',
  },
];
