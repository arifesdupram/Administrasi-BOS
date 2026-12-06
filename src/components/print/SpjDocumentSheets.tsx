import React from 'react';
import {
  BkuTransaction,
  LAMPIRAN_OPTIONS,
  LampiranKey,
  RkasItem,
  SchoolProfile,
} from '../../types/bos';
import {
  BULAN_NAMES,
  formatAngka,
  formatRupiah,
  formatTanggalIndonesia,
  generateOfflineLaporanNarasi,
  getNamaHari,
  isAttendanceParticipant,
  isHonorPaymentTransaction,
  isHonorRecipient,
  terbilangRupiah,
} from '../../utils/formatters';
import { KopSuratPrint } from './KopSuratPrint';

const STANDAR_BOS_MAP: Record<string, string> = {
  '01': 'Pengembangan Kompetensi Lulusan',
  '02': 'Pengembangan Standar Isi',
  '03': 'Pengembangan Standar Proses',
  '04': 'Pengembangan Pendidik dan Tenaga Kependidikan',
  '05': 'Pengembangan Sarana dan Prasarana Sekolah',
  '06': 'Pengembangan Standar Pengelolaan',
  '07': 'Pengembangan Standar Pembiayaan',
  '08': 'Pengembangan dan Implementasi Sistem Penilaian',
};

interface SpjDocumentSheetsProps {
  trx: BkuTransaction;
  schoolProfile: SchoolProfile;
  tahun: number;
  rkasItems?: RkasItem[];
  forceShowTaxOnKwitansi?: boolean;
  lampiranOverride?: Record<LampiranKey, boolean>;
  visibleOnScreenFilter?: (key: LampiranKey) => boolean;
  bannerPrefix?: string;
}

export const SpjDocumentSheets: React.FC<SpjDocumentSheetsProps> = ({
  trx,
  schoolProfile,
  tahun,
  rkasItems = [],
  forceShowTaxOnKwitansi = false,
  lampiranOverride,
  visibleOnScreenFilter,
  bannerPrefix,
}) => {
  const effectiveLampiran = lampiranOverride ?? trx.selectedLampiran;
  const activeAttachmentsList = LAMPIRAN_OPTIONS.filter((opt) => effectiveLampiran[opt.key]);

  const shouldShowOnScreen = (key: LampiranKey) =>
    visibleOnScreenFilter ? visibleOnScreenFilter(key) : true;

  const getDocOrderInfo = (key: LampiranKey) => {
    const idx = activeAttachmentsList.findIndex((item) => item.key === key);
    return {
      index: idx + 1,
      total: activeAttachmentsList.length,
      label: activeAttachmentsList[idx]?.label ?? '',
    };
  };

  const renderSheetBanner = (key: LampiranKey) => {
    const info = getDocOrderInfo(key);
    return (
      <div
        className={`no-print max-w-[210mm] mx-auto mb-1.5 flex items-center justify-between text-xs text-slate-500 px-1 ${
          shouldShowOnScreen(key) ? '' : 'hidden'
        }`}
      >
        <span className="font-semibold text-slate-700 truncate pr-3">
          {bannerPrefix ? `${bannerPrefix} · ` : ''}
          Dokumen {info.index} dari {info.total} — {info.label}
        </span>
        <span className="shrink-0">Ukuran Kertas A4</span>
      </div>
    );
  };

  const sumberDanaLabel =
    trx.sumberDana === 'Lainnya' && trx.sumberDanaCustom
      ? trx.sumberDanaCustom
      : `BOS ${trx.sumberDana}`;

  const pelaksanaNama = trx.spjDetails.pelaksanaNama?.trim() || schoolProfile.bendaharaNama;
  const pelaksanaNip = trx.spjDetails.pelaksanaNip?.trim() || schoolProfile.bendaharaNip;

  // Tanggal mengundang menyesuaikan tgl pemesanan; tanggal kwitansi & pelaksanaan menyesuaikan tgl penerimaan barang
  const tglPemesanan = trx.spjDetails.tanggalPesanan || trx.tanggal;
  const tglPenerimaanBarang = trx.spjDetails.tanggalBapb || trx.tanggal;

  const [bapbYearStr, bapbMonthStr, bapbDayStr] = tglPenerimaanBarang.split('-');
  const bapbDayText = bapbDayStr ? String(Number(bapbDayStr)) : '-';
  const bapbMonthText = BULAN_NAMES[(Number(bapbMonthStr) || 1) - 1] ?? '-';
  const bapbYearText = bapbYearStr || String(tahun);

  const bapbItems =
    trx.items.length > 0
      ? trx.items
      : [
          {
            id: 'bapb_fb',
            namaBarang: trx.uraian,
            volume: 1,
            satuan: 'Paket',
            hargaSatuan: trx.totalBruto,
            jumlah: trx.totalBruto,
            kondisi: 'Baik / Sesuai',
          },
        ];
  const bapbTotalAmount =
    trx.items.length > 0 ? trx.items.reduce((acc, it) => acc + (it.jumlah || 0), 0) : trx.totalBruto;

  const showTaxOnKwitansi =
    (isHonorPaymentTransaction(trx, effectiveLampiran) &&
      trx.pajak.kenaPajak &&
      trx.pajak.totalPajak > 0) ||
    forceShowTaxOnKwitansi;
  const daftarHadirPeserta = trx.peserta.filter(isAttendanceParticipant);
  const honorPeserta = trx.peserta.filter(isHonorRecipient);

  const matchedRkas = rkasItems.find(
    (r) =>
      r.sumberDana === trx.sumberDana &&
      ((trx.kodeKegiatan && trx.kodeKegiatan !== '-' && r.kodeKegiatan === trx.kodeKegiatan) ||
        (trx.kodeRekening && trx.kodeRekening !== '-' && r.kodeRekening === trx.kodeRekening))
  );
  const kegParts = (trx.kodeKegiatan || '').split('.').filter(Boolean);
  const kegLevel1 = kegParts[0] || '-';
  const kegLevel2 = kegParts.length >= 2 ? `${kegParts[0]}.${kegParts[1]}` : trx.kodeKegiatan || '-';
  const standarNama = STANDAR_BOS_MAP[kegLevel1] || `Program ${sumberDanaLabel}`;
  const subKegiatanNama = matchedRkas?.namaKegiatan || trx.uraian;
  const rincianKegiatanNama = matchedRkas?.uraian || trx.uraian;
  const rekeningNama = matchedRkas?.uraian || trx.uraian;
  const kwitansiLogo = schoolProfile.logoKiri || schoolProfile.logoKanan;

  return (
    <>
      {/* 1. KWITANSI / SURAT BUKTI PENGELUARAN / BELANJA (FORMULIR KAS KELUAR) */}
      {effectiveLampiran.kwitansi && (
        <div className={`spj-page-break ${shouldShowOnScreen('kwitansi') ? '' : 'hidden print:block'}`}>
          {renderSheetBanner('kwitansi')}
          <div className="print-sheet spj-doc bg-white border border-slate-300 shadow-xs rounded-lg px-6 py-7 sm:px-[14mm] sm:py-[12mm] max-w-[210mm] mx-auto text-[10pt]">
            <div className="avoid-break border-[1.5px] border-black">
              {/* Header 3 Kolom: Logo | Pemerintah Kab + Judul + No/Tgl BKU | Formulir Kas Keluar */}
              <div className="grid grid-cols-12 border-b border-black">
                <div className="col-span-2 border-r border-black p-2 flex items-center justify-center">
                  {kwitansiLogo ? (
                    <img
                      src={kwitansiLogo}
                      alt="Logo Daerah"
                      referrerPolicy="no-referrer"
                      className="max-h-16 max-w-full object-contain"
                    />
                  ) : (
                    <div className="w-12 h-12 border border-dashed border-slate-400 flex items-center justify-center text-[8pt] text-slate-500 text-center leading-tight">
                      Logo Daerah
                    </div>
                  )}
                </div>

                <div className="col-span-8 flex flex-col">
                  {/* Pemerintah Kabupaten & Surat Bukti Pengeluaran TANPA garis pemisah di antaranya */}
                  <div className="text-center font-bold uppercase text-[10.5pt] pt-1.5 pb-0.5 px-2 leading-snug">
                    {schoolProfile.kopBaris1 ||
                      `PEMERINTAH KABUPATEN ${schoolProfile.kabupatenKota.toUpperCase()}`}
                  </div>
                  <div className="text-center font-bold uppercase text-[10.5pt] pt-0.5 pb-1.5 px-2 border-b border-black leading-snug">
                    SURAT BUKTI PENGELUARAN / BELANJA
                  </div>
                  {/* Nomor BKU & Tanggal BKU TANPA garis pemisah di antaranya */}
                  <table className="w-full text-[9.5pt]">
                    <tbody>
                      <tr>
                        <td className="w-28 px-2 pt-1.5 pb-0.5 font-semibold">Nomor BKU</td>
                        <td className="w-3 pt-1.5 pb-0.5">:</td>
                        <td className="px-1 pt-1.5 pb-0.5 font-bold tabular-nums">
                          {trx.noBpu || '-'} / {trx.metodeBayar} / {tahun}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-2 pt-0.5 pb-1.5 font-semibold">Tanggal BKU</td>
                        <td className="pt-0.5 pb-1.5">:</td>
                        <td className="px-1 pt-0.5 pb-1.5 tabular-nums">
                          {formatTanggalIndonesia(tglPenerimaanBarang)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="col-span-2 border-l border-black p-2 flex items-center justify-center text-center font-bold uppercase text-[9.5pt] leading-snug">
                  FORMULIR KAS KELUAR
                </div>
              </div>

              {/* Unit Organisasi & Sub Unit Organisasi (tanpa garis vertikal pemisah label & isi) */}
              <table className="w-full text-[9.5pt] border-b border-black">
                <tbody>
                  <tr className="border-b border-black">
                    <td className="w-40 px-2.5 py-1 font-semibold">Unit Organisasi :</td>
                    <td className="px-2 py-1 tabular-nums">
                      {schoolProfile.unitOrganisasi || '1.01.0.00.0.00.01.0000'}{' '}
                      {schoolProfile.kopBaris2 || 'DINAS PENDIDIKAN'}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-2.5 py-1 font-semibold">Sub Unit Organisasi :</td>
                    <td className="px-2 py-1 font-semibold">{schoolProfile.namaSekolah}</td>
                  </tr>
                </tbody>
              </table>

              {/* Sudah Terima dari Bendahara BOS */}
              <div className="px-2.5 py-2 border-b border-black space-y-1 text-[9.5pt]">
                <div>Sudah terima dari Bendahara BOS ,</div>
                <table className="w-full leading-[1.4]">
                  <tbody>
                    <tr>
                      <td className="w-36 py-0.5 align-top">Uang sejumlah</td>
                      <td className="w-3 py-0.5 align-top">:</td>
                      <td className="py-0.5">
                        <span className="inline-flex items-center gap-6 font-bold">
                          <span>Rp</span>
                          <span className="text-[11pt] tabular-nums">
                            {formatAngka(trx.totalBruto)}
                          </span>
                        </span>
                        <span className="ml-8 italic">
                          Secara {trx.metodeBayar === 'Tunai' ? 'Tunai' : 'Bank'}
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5 align-top">Terbilang</td>
                      <td className="py-0.5 align-top">:</td>
                      <td className="py-0.5 font-semibold italic">
                        {terbilangRupiah(trx.totalBruto)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Yaitu untuk pembayaran (dengan garis horizontal di bagian atasnya) */}
              <div className="px-2.5 py-2 border-b border-black text-[9.5pt]">
                <div className="font-semibold mb-1">Yaitu untuk pembayaran:</div>
                <table className="w-full text-[9pt] leading-[1.35]">
                  <tbody>
                    <tr>
                      <td className="w-36 py-0.5 align-top">Kegiatan</td>
                      <td className="w-3 py-0.5 align-top">:</td>
                      <td className="w-28 py-0.5 align-top tabular-nums">{kegLevel1}</td>
                      <td className="py-0.5 align-top">{standarNama}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5 align-top">Sub Kegiatan</td>
                      <td className="py-0.5 align-top">:</td>
                      <td className="py-0.5 align-top tabular-nums">{kegLevel2}</td>
                      <td className="py-0.5 align-top">{subKegiatanNama}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5 align-top">Kode Kegiatan</td>
                      <td className="py-0.5 align-top">:</td>
                      <td className="py-0.5 align-top tabular-nums">{trx.kodeKegiatan || '-'}</td>
                      <td className="py-0.5 align-top">{rincianKegiatanNama}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5 align-top">Kode Rekening Belanja</td>
                      <td className="py-0.5 align-top">:</td>
                      <td className="py-0.5 align-top tabular-nums">{trx.kodeRekening || '-'}</td>
                      <td className="py-0.5 align-top">{rekeningNama}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5 align-top">Untuk Keperluan</td>
                      <td className="py-0.5 align-top">:</td>
                      <td className="py-0.5 align-top font-semibold" colSpan={2}>
                        {trx.uraian}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Diterima Oleh (Kiri) & Informasi Potongan Pajak / Persediaan (Kanan) */}
              <div className="grid grid-cols-12 border-b border-black text-[9pt]">
                {/* Kolom Kiri: Diterima Oleh + TTD Penerima */}
                <div className="col-span-6 p-2.5 flex flex-col justify-between">
                  <div>
                    <div className="font-semibold mb-1">Diterima oleh:</div>
                    <table className="w-full leading-[1.35]">
                      <tbody>
                        <tr>
                          <td className="w-20 py-0.5 align-top">Nama</td>
                          <td className="w-3 py-0.5 align-top">:</td>
                          <td className="py-0.5 font-semibold">{trx.penerima}</td>
                        </tr>
                        <tr>
                          <td className="py-0.5 align-top">NPWP</td>
                          <td className="py-0.5 align-top">:</td>
                          <td className="py-0.5 tabular-nums">{trx.npwpPenerima || '-'}</td>
                        </tr>
                        <tr>
                          <td className="py-0.5 align-top">Alamat</td>
                          <td className="py-0.5 align-top">:</td>
                          <td className="py-0.5">{trx.alamatPenerima || '-'}</td>
                        </tr>
                        <tr>
                          <td className="py-0.5 align-top">Nama Bank</td>
                          <td className="py-0.5 align-top">:</td>
                          <td className="py-0.5">{trx.bankPenerima || '-'}</td>
                        </tr>
                        <tr>
                          <td className="py-0.5 align-top">Rekening</td>
                          <td className="py-0.5 align-top">:</td>
                          <td className="py-0.5 tabular-nums">{trx.rekeningPenerima || '-'}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-5 mb-2 flex flex-col items-center text-center">
                    {trx.totalBruto > 5000000 ? (
                      <div className="border border-dashed border-black px-3 py-1.5 text-[8pt] mb-3">
                        Materai Rp 10.000
                        <span className="block">(TTD, Nama Pemilik &amp; Cap Toko)</span>
                      </div>
                    ) : (
                      <div className="h-12" />
                    )}
                    <div>....................................................</div>
                  </div>
                </div>

                {/* Kolom Kanan: Informasi Potongan Pajak + Persediaan */}
                <div className="col-span-6 border-l border-black flex flex-col justify-between">
                  {showTaxOnKwitansi ? (
                    <div>
                      <div className="text-center font-semibold py-1 border-b border-black">
                        Informasi Potongan Pajak
                      </div>
                      <table className="w-full border-collapse text-[8.5pt] tabular-nums">
                        <thead>
                          <tr className="border-b border-black">
                            <th className="py-1 px-1.5 text-center font-semibold border-r border-black">
                              Jumlah Kotor
                            </th>
                            <th
                              className="py-1 px-1.5 text-center font-semibold border-r border-black"
                              colSpan={2}
                            >
                              Potongan
                            </th>
                            <th className="py-1 px-1.5 text-center font-semibold">Jumlah Bersih</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td
                              rowSpan={5}
                              className="py-1.5 px-1.5 text-right font-bold align-top border-r border-b border-black whitespace-nowrap"
                            >
                              Rp {formatAngka(trx.totalBruto)}
                            </td>
                            <td className="py-0.5 px-1.5 border-r border-black">PPN</td>
                            <td className="py-0.5 px-1.5 text-right border-r border-black whitespace-nowrap">
                              Rp {trx.pajak.ppn > 0 ? formatAngka(trx.pajak.ppn) : '-'}
                            </td>
                            <td
                              rowSpan={5}
                              className="py-1.5 px-1.5 text-right font-bold align-top border-b border-black whitespace-nowrap"
                            >
                              Rp {formatAngka(trx.totalNetto)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-0.5 px-1.5 border-r border-black">PPh 21</td>
                            <td className="py-0.5 px-1.5 text-right border-r border-black whitespace-nowrap">
                              Rp {trx.pajak.pph21 > 0 ? formatAngka(trx.pajak.pph21) : '-'}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-0.5 px-1.5 border-r border-black">PPh 22</td>
                            <td className="py-0.5 px-1.5 text-right border-r border-black whitespace-nowrap">
                              Rp {trx.pajak.pph22 > 0 ? formatAngka(trx.pajak.pph22) : '-'}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-0.5 px-1.5 border-r border-black">PPh 23</td>
                            <td className="py-0.5 px-1.5 text-right border-r border-black whitespace-nowrap">
                              Rp {trx.pajak.pph23 > 0 ? formatAngka(trx.pajak.pph23) : '-'}
                            </td>
                          </tr>
                          <tr className="border-b border-black">
                            <td className="py-0.5 px-1.5 border-r border-black">PAD 10%</td>
                            <td className="py-0.5 px-1.5 text-right border-r border-black whitespace-nowrap">
                              Rp{' '}
                              {trx.pajak.pajakDaerah > 0 ? formatAngka(trx.pajak.pajakDaerah) : '-'}
                            </td>
                          </tr>
                          <tr>
                            <td />
                            <td className="py-1 px-1.5 font-bold border-l border-r border-b border-black">
                              Jumlah
                            </td>
                            <td className="py-1 px-1.5 text-right font-bold border-r border-b border-black whitespace-nowrap">
                              Rp {trx.pajak.totalPajak > 0 ? formatAngka(trx.pajak.totalPajak) : '-'}
                            </td>
                            <td />
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="border-b border-black p-3">
                      <div className="text-[8.5pt] font-semibold">Jumlah Pembayaran :</div>
                      <div className="text-[12pt] font-bold tabular-nums mt-0.5">
                        Rp {formatAngka(trx.totalBruto)}
                      </div>
                    </div>
                  )}

                  <div className="p-2.5 text-[8.5pt] leading-[1.45]">
                    Barang-barang termaksud telah masuk buku persediaan / inventarisasi pada tanggal{' '}
                    <strong>{formatTanggalIndonesia(tglPenerimaanBarang)}</strong>
                  </div>
                </div>
              </div>

              {/* Tanda Tangan Kepala Sekolah & Bendahara BOS (dengan garis vertikal pemisah di tengah) */}
              <div className="grid grid-cols-2 text-center text-[9.5pt]">
                <div className="py-3 px-4 border-r border-black">
                  <div>Setuju Dibayarkan</div>
                  <div className="font-semibold">KEPALA SEKOLAH</div>
                  <div className="h-14" />
                  <div className="font-bold underline">{schoolProfile.kepalaSekolahNama}</div>
                  <div className="tabular-nums">NIP. {schoolProfile.kepalaSekolahNip}</div>
                </div>
                <div className="py-3 px-4">
                  <div>Yang Membayarkan</div>
                  <div className="font-semibold">BENDAHARA BOS</div>
                  <div className="h-14" />
                  <div className="font-bold underline">{schoolProfile.bendaharaNama}</div>
                  <div className="tabular-nums">NIP. {schoolProfile.bendaharaNip}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. SURAT PEMESANAN (Dengan Kop Sekolah) */}
      {effectiveLampiran.suratPesanan && (
        <div
          className={`spj-page-break ${shouldShowOnScreen('suratPesanan') ? '' : 'hidden print:block'}`}
        >
          {renderSheetBanner('suratPesanan')}
          <div className="print-sheet spj-doc bg-white border border-slate-300 shadow-xs rounded-lg px-6 py-7 sm:px-[18mm] sm:py-[14mm] max-w-[210mm] mx-auto text-[11pt]">
            <KopSuratPrint profile={schoolProfile} />

            <div className="text-center mb-5">
              <div className="text-[12.5pt] font-bold underline uppercase tracking-[0.06em]">
                SURAT PEMESANAN
              </div>
            </div>

            <div className="flex justify-between items-start gap-6 mb-5 text-[10.5pt]">
              <table>
                <tbody>
                  <tr>
                    <td className="w-20 py-0.5 align-top">Nomor</td>
                    <td className="w-4 py-0.5 align-top">:</td>
                    <td className="py-0.5">{trx.spjDetails.nomorSuratPesanan}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 align-top">Lampiran</td>
                    <td className="py-0.5 align-top">:</td>
                    <td className="py-0.5">-</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 align-top">Hal</td>
                    <td className="py-0.5 align-top">:</td>
                    <td className="py-0.5 font-bold">Pemesanan Barang / Jasa</td>
                  </tr>
                </tbody>
              </table>

              <div className="w-64 shrink-0 leading-[1.45]">
                <div>Kepada Yth.</div>
                <div className="font-bold">{trx.penerima}</div>
                {trx.alamatPenerima && <div>{trx.alamatPenerima}</div>}
                <div>di Tempat</div>
              </div>
            </div>

            <div className="mb-3 leading-[1.55]">
              <div>Dengan Hormat,</div>
              <p className="mt-1 text-justify">
                Dengan ini kami mengajukan pesanan barang dengan perincian sebagai berikut :
              </p>
            </div>

            <table className="w-full border-collapse border border-black text-[10pt] mb-4">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-black py-1.5 px-2 text-center w-12">No</th>
                  <th className="border border-black py-1.5 px-2.5 text-left">Jenis Barang</th>
                  <th className="border border-black py-1.5 px-2 text-center w-24">Jumlah</th>
                  <th className="border border-black py-1.5 px-2 text-center w-28">Satuan</th>
                </tr>
              </thead>
              <tbody>
                {(trx.items.length > 0
                  ? trx.items
                  : [
                      {
                        id: 'fallback',
                        namaBarang: trx.uraian,
                        volume: 1,
                        satuan: 'Paket',
                        hargaSatuan: trx.totalBruto,
                        jumlah: trx.totalBruto,
                      },
                    ]
                ).map((it, idx) => (
                  <tr key={it.id}>
                    <td className="border border-black py-1.5 px-2 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-black py-1.5 px-2.5">{it.namaBarang}</td>
                    <td className="border border-black py-1.5 px-2 text-center tabular-nums">
                      {it.volume}
                    </td>
                    <td className="border border-black py-1.5 px-2 text-center">{it.satuan}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mb-8 space-y-2.5 text-justify leading-[1.55]">
              <p>
                Penyerahan dan / Pengiriman barang kami harapkan sesuai tanggal pesanan dan
                pembayaran akan kami lakukan setelah barang kami terima.
              </p>
              <p>
                Demikian permohonan kami atas perhatian dan kerjasamanya diucapkan terima kasih.
              </p>
            </div>

            <div className="avoid-break flex justify-end text-[10.5pt]">
              <div className="w-72 text-center">
                <div>
                  {schoolProfile.kabupatenKota},{' '}
                  {formatTanggalIndonesia(trx.spjDetails.tanggalPesanan)}
                </div>
                <div>Kepala {schoolProfile.namaSekolah}</div>
                <div className="h-16" />
                <div className="font-bold underline">{schoolProfile.kepalaSekolahNama}</div>
                <div className="tabular-nums">NIP. {schoolProfile.kepalaSekolahNip}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. BERITA ACARA PENERIMAAN BARANG / BAPB (Dengan Kop Sekolah) */}
      {effectiveLampiran.bapb && (
        <div className={`spj-page-break ${shouldShowOnScreen('bapb') ? '' : 'hidden print:block'}`}>
          {renderSheetBanner('bapb')}
          <div className="print-sheet spj-doc bg-white border border-slate-300 shadow-xs rounded-lg px-6 py-7 sm:px-[18mm] sm:py-[14mm] max-w-[210mm] mx-auto text-[11pt]">
            <KopSuratPrint profile={schoolProfile} />

            <div className="text-center mb-5">
              <div className="text-[12pt] font-bold underline uppercase tracking-[0.04em]">
                BERITA ACARA PENERIMAAN BARANG
              </div>
              <div className="text-[10.5pt] mt-0.5">Nomor: {trx.spjDetails.nomorBapb}</div>
            </div>

            <p className="mb-3 leading-[1.55] text-justify">
              Pada hari <strong>{getNamaHari(trx.spjDetails.tanggalBapb) || '-'}</strong> tanggal{' '}
              <strong>{bapbDayText}</strong> bulan <strong>{bapbMonthText}</strong> tahun{' '}
              <strong>{bapbYearText}</strong>, yang bertandatangan di bawah ini:
            </p>

            <table className="w-full text-[10.5pt] mb-3.5 leading-[1.5]">
              <tbody>
                <tr>
                  <td className="w-28 py-0.5 align-top">Nama</td>
                  <td className="w-4 py-0.5 align-top">:</td>
                  <td className="py-0.5 font-bold">{schoolProfile.pengurusBarangNama}</td>
                </tr>
                <tr>
                  <td className="py-0.5 align-top">NIP</td>
                  <td className="py-0.5 align-top">:</td>
                  <td className="py-0.5 tabular-nums">{schoolProfile.pengurusBarangNip}</td>
                </tr>
                <tr>
                  <td className="py-0.5 align-top">Jabatan</td>
                  <td className="py-0.5 align-top">:</td>
                  <td className="py-0.5">Pengurus Barang</td>
                </tr>
              </tbody>
            </table>

            <p className="mb-3.5 leading-[1.55] text-justify">
              Berdasarkan surat pesanan tanggal{' '}
              <strong>{formatTanggalIndonesia(trx.spjDetails.tanggalPesanan)}</strong> sebagai
              pengurus barang telah menerima barang / pekerjaan yang diserahkan oleh{' '}
              <strong>{trx.penerima}</strong> sesuai pesanan sebagai berikut :
            </p>

            <table className="w-full border-collapse border border-black text-[9.5pt] mb-4">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-black py-1.5 px-2 text-center w-9">No</th>
                  <th className="border border-black py-1.5 px-2 text-left">Jenis Barang</th>
                  <th className="border border-black py-1.5 px-2 text-center w-16">Volume</th>
                  <th className="border border-black py-1.5 px-2 text-center w-20">Satuan</th>
                  <th className="border border-black py-1.5 px-2 text-right w-28">
                    Harga Satuan (Rp)
                  </th>
                  <th className="border border-black py-1.5 px-2 text-right w-28">Jumlah (Rp)</th>
                </tr>
              </thead>
              <tbody>
                {bapbItems.map((it, idx) => (
                  <tr key={it.id}>
                    <td className="border border-black py-1.5 px-2 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-black py-1.5 px-2">{it.namaBarang}</td>
                    <td className="border border-black py-1.5 px-2 text-center tabular-nums">
                      {it.volume}
                    </td>
                    <td className="border border-black py-1.5 px-2 text-center">{it.satuan}</td>
                    <td className="border border-black py-1.5 px-2 text-right tabular-nums">
                      {formatAngka(it.hargaSatuan)}
                    </td>
                    <td className="border border-black py-1.5 px-2 text-right tabular-nums">
                      {formatAngka(it.jumlah)}
                    </td>
                  </tr>
                ))}
                <tr className="font-bold bg-slate-50">
                  <td colSpan={5} className="border border-black py-1.5 px-2 text-right">
                    Jumlah Total
                  </td>
                  <td className="border border-black py-1.5 px-2 text-right tabular-nums">
                    {formatRupiah(bapbTotalAmount)}
                  </td>
                </tr>
              </tbody>
            </table>

            <p className="mb-7 text-justify leading-[1.55]">
              Demikian Berita Acara Penerimaan Barang ini dibuat untuk dapat digunakan sebagaimana
              mestinya.
            </p>

            <div className="avoid-break grid grid-cols-2 gap-8 text-center text-[10.5pt]">
              <div>
                <div>Pihak Kedua</div>
                <div>Yang Menyerahkan,</div>
                <div className="h-16" />
                <div>....................................................</div>
              </div>
              <div>
                <div>Pihak Pertama</div>
                <div>Pengurus Barang / Yang Menerima,</div>
                <div className="h-16" />
                <div>....................................................</div>
                <div>NIP. .............................................</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. SURAT TUGAS (Dengan Kop Sekolah) */}
      {effectiveLampiran.suratTugas && (
        <div
          className={`spj-page-break ${shouldShowOnScreen('suratTugas') ? '' : 'hidden print:block'}`}
        >
          {renderSheetBanner('suratTugas')}
          <div className="print-sheet spj-doc bg-white border border-slate-300 shadow-xs rounded-lg px-6 py-7 sm:px-[18mm] sm:py-[14mm] max-w-[210mm] mx-auto text-[11pt]">
            <KopSuratPrint profile={schoolProfile} />

            <div className="text-center mb-5">
              <div className="text-[12.5pt] font-bold underline uppercase tracking-[0.12em]">
                SURAT TUGAS
              </div>
              <div className="text-[10.5pt] mt-0.5">Nomor: {trx.spjDetails.nomorSuratTugas}</div>
            </div>

            <table className="w-full text-[11pt] mb-3 leading-[1.5]">
              <tbody>
                <tr>
                  <td className="w-28 py-1 align-top font-bold">Dasar</td>
                  <td className="w-4 py-1 align-top">:</td>
                  <td className="py-1 text-justify">{trx.spjDetails.dasarTugas}</td>
                </tr>
              </tbody>
            </table>

            <div className="text-center font-bold tracking-[0.08em] uppercase my-3">
              MENUGASKAN :
            </div>

            <table className="w-full border-collapse border border-black text-[10pt] mb-4">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-black py-1.5 px-2 text-center w-10">No</th>
                  <th className="border border-black py-1.5 px-2 text-left">Nama</th>
                  <th className="border border-black py-1.5 px-2 text-left">NIP / Golongan</th>
                  <th className="border border-black py-1.5 px-2 text-left">Jabatan / Peran</th>
                </tr>
              </thead>
              <tbody>
                {(trx.peserta.length > 0
                  ? trx.peserta
                  : [
                      {
                        id: 'st_fb',
                        nama: schoolProfile.bendaharaNama,
                        nipGolongan: schoolProfile.bendaharaNip,
                        jabatan: 'Pelaksana Kegiatan',
                      },
                    ]
                ).map((p, idx) => (
                  <tr key={p.id}>
                    <td className="border border-black py-1.5 px-2 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-black py-1.5 px-2 font-semibold">{p.nama}</td>
                    <td className="border border-black py-1.5 px-2 tabular-nums">
                      {p.nipGolongan || '-'}
                    </td>
                    <td className="border border-black py-1.5 px-2">{p.jabatan}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <table className="w-full text-[11pt] mb-6 leading-[1.5]">
              <tbody>
                <tr>
                  <td className="w-28 py-1 align-top font-bold">Untuk</td>
                  <td className="w-4 py-1 align-top">:</td>
                  <td className="py-1">{trx.uraian}</td>
                </tr>
                <tr>
                  <td className="py-1 align-top font-bold">Hari / Tanggal</td>
                  <td className="py-1 align-top">:</td>
                  <td className="py-1">
                    {getNamaHari(tglPenerimaanBarang)}, {formatTanggalIndonesia(tglPenerimaanBarang)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1 align-top font-bold">Tempat</td>
                  <td className="py-1 align-top">:</td>
                  <td className="py-1">
                    {trx.spjDetails.tempatAcara || schoolProfile.namaSekolah}
                  </td>
                </tr>
              </tbody>
            </table>

            <p className="mb-8 text-justify leading-[1.55]">
              Demikian Surat Tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab dan
              melaporkan hasilnya setelah selesai melaksanakan tugas.
            </p>

            <div className="avoid-break flex justify-end text-[10.5pt]">
              <div className="w-68 text-center">
                <div>
                  {schoolProfile.kabupatenKota},{' '}
                  {formatTanggalIndonesia(tglPemesanan)}
                </div>
                <div>Kepala {schoolProfile.namaSekolah},</div>
                <div className="h-16" />
                <div className="font-bold underline">{schoolProfile.kepalaSekolahNama}</div>
                <div className="tabular-nums">NIP. {schoolProfile.kepalaSekolahNip}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. SURAT UNDANGAN (Dengan Kop Sekolah) */}
      {effectiveLampiran.undangan && (
        <div
          className={`spj-page-break ${shouldShowOnScreen('undangan') ? '' : 'hidden print:block'}`}
        >
          {renderSheetBanner('undangan')}
          <div className="print-sheet spj-doc bg-white border border-slate-300 shadow-xs rounded-lg px-6 py-7 sm:px-[18mm] sm:py-[14mm] max-w-[210mm] mx-auto text-[11pt]">
            <KopSuratPrint profile={schoolProfile} />

            <div className="flex justify-between items-start gap-6 mb-5 text-[10.5pt]">
              <table>
                <tbody>
                  <tr>
                    <td className="w-20 py-0.5 align-top">Nomor</td>
                    <td className="w-4 py-0.5 align-top">:</td>
                    <td className="py-0.5">{trx.spjDetails.nomorUndangan}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 align-top">Sifat</td>
                    <td className="py-0.5 align-top">:</td>
                    <td className="py-0.5">{trx.spjDetails.sifatUndangan || 'Penting'}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 align-top">Lampiran</td>
                    <td className="py-0.5 align-top">:</td>
                    <td className="py-0.5">1 Berkas</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 align-top">Hal</td>
                    <td className="py-0.5 align-top">:</td>
                    <td className="py-0.5 font-bold">Undangan Kegiatan</td>
                  </tr>
                </tbody>
              </table>

              <div className="text-right shrink-0">
                {schoolProfile.kabupatenKota},{' '}
                {formatTanggalIndonesia(tglPemesanan)}
              </div>
            </div>

            <div className="mb-4 leading-[1.45]">
              <div>Kepada Yth.</div>
              <div className="font-bold">Bapak/Ibu Guru, Tenaga Kependidikan, &amp; Narasumber</div>
              <div>di Tempat</div>
            </div>

            <p className="mb-3.5 text-justify leading-[1.55]">
              Dengan hormat, mengharap kehadiran Bapak/Ibu dalam kegiatan{' '}
              <strong>{trx.uraian}</strong> yang insya Allah akan diselenggarakan pada:
            </p>

            <div className="pl-8 mb-4">
              <table className="w-full text-[11pt] leading-[1.5]">
                <tbody>
                  <tr>
                    <td className="w-36 py-1 align-top">Hari / Tanggal</td>
                    <td className="w-4 py-1 align-top">:</td>
                    <td className="py-1 font-bold">
                      {getNamaHari(tglPenerimaanBarang)}, {formatTanggalIndonesia(tglPenerimaanBarang)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 align-top">Waktu</td>
                    <td className="py-1 align-top">:</td>
                    <td className="py-1">{trx.spjDetails.waktuAcara}</td>
                  </tr>
                  <tr>
                    <td className="py-1 align-top">Tempat</td>
                    <td className="py-1 align-top">:</td>
                    <td className="py-1">{trx.spjDetails.tempatAcara}</td>
                  </tr>
                  <tr>
                    <td className="py-1 align-top">Acara</td>
                    <td className="py-1 align-top">:</td>
                    <td className="py-1">{trx.uraian}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="mb-8 text-justify leading-[1.55]">
              Mengingat pentingnya kegiatan tersebut, dimohon kehadiran Bapak/Ibu tepat pada
              waktunya. Atas perhatian dan kerja sama Bapak/Ibu kami sampaikan terima kasih.
            </p>

            <div className="avoid-break flex justify-end text-[10.5pt]">
              <div className="w-68 text-center">
                <div>Kepala {schoolProfile.namaSekolah},</div>
                <div className="h-16" />
                <div className="font-bold underline">{schoolProfile.kepalaSekolahNama}</div>
                <div className="tabular-nums">NIP. {schoolProfile.kepalaSekolahNip}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. DAFTAR HADIR */}
      {effectiveLampiran.daftarHadir && (
        <div
          className={`spj-page-break ${shouldShowOnScreen('daftarHadir') ? '' : 'hidden print:block'}`}
        >
          {renderSheetBanner('daftarHadir')}
          <div className="print-sheet spj-doc bg-white border border-slate-300 shadow-xs rounded-lg px-6 py-7 sm:px-[18mm] sm:py-[14mm] max-w-[210mm] mx-auto text-[10.5pt]">
            <div className="text-center border-b-2 border-black pb-3 mb-4">
              <div className="text-[12.5pt] font-bold uppercase tracking-[0.04em]">
                DAFTAR HADIR PESERTA KEGIATAN
              </div>
              <div className="text-[11pt] font-bold uppercase mt-0.5">
                {schoolProfile.namaSekolah}
              </div>
            </div>

            <table className="w-full text-[10.5pt] mb-4 leading-[1.45]">
              <tbody>
                <tr>
                  <td className="w-32 py-0.5 align-top">Nama Kegiatan</td>
                  <td className="w-4 py-0.5 align-top">:</td>
                  <td className="py-0.5 font-bold">{trx.uraian}</td>
                </tr>
                <tr>
                  <td className="py-0.5 align-top">Hari / Tanggal</td>
                  <td className="py-0.5 align-top">:</td>
                  <td className="py-0.5">
                    {getNamaHari(tglPenerimaanBarang)}, {formatTanggalIndonesia(tglPenerimaanBarang)}
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5 align-top">Tempat</td>
                  <td className="py-0.5 align-top">:</td>
                  <td className="py-0.5">{trx.spjDetails.tempatAcara}</td>
                </tr>
              </tbody>
            </table>

            <table className="w-full border-collapse border border-black text-[10pt] mb-6">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-black py-2 px-2 text-center w-10">No</th>
                  <th className="border border-black py-2 px-2 text-left">Nama Lengkap</th>
                  <th className="border border-black py-2 px-2 text-left">Jabatan / Instansi</th>
                  <th className="border border-black py-2 px-2 text-center w-48" colSpan={2}>
                    Tanda Tangan
                  </th>
                </tr>
              </thead>
              <tbody>
                {(daftarHadirPeserta.length > 0
                  ? daftarHadirPeserta
                  : Array.from({ length: 8 }, (_, idx) => ({
                      id: `empty_dh_${idx}`,
                      nama: '',
                      jabatan: '',
                      instansi: '',
                    }))
                ).map((p, idx) => (
                  <tr key={p.id}>
                    <td className="border border-black py-3 px-2 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-black py-3 px-2 font-semibold">{p.nama}</td>
                    <td className="border border-black py-3 px-2">
                      {p.jabatan}
                      {p.instansi ? ` (${p.instansi})` : ''}
                    </td>
                    <td className="border border-black py-3 px-2 text-left w-24 tabular-nums">
                      {idx % 2 === 0 ? `${idx + 1}. ..............` : ''}
                    </td>
                    <td className="border border-black py-3 px-2 text-left w-24 tabular-nums">
                      {idx % 2 === 1 ? `${idx + 1}. ..............` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="avoid-break flex justify-end text-[10.5pt]">
              <div className="w-68 text-center">
                <div>
                  {schoolProfile.kabupatenKota}, {formatTanggalIndonesia(tglPenerimaanBarang)}
                </div>
                <div>Mengetahui, Kepala {schoolProfile.namaSekolah}</div>
                <div className="h-16" />
                <div className="font-bold underline">{schoolProfile.kepalaSekolahNama}</div>
                <div className="tabular-nums">NIP. {schoolProfile.kepalaSekolahNip}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. DAFTAR PENERIMAAN HONORARIUM */}
      {effectiveLampiran.tandaTerimaHonor && (
        <div
          className={`spj-page-break ${shouldShowOnScreen('tandaTerimaHonor') ? '' : 'hidden print:block'}`}
        >
          {renderSheetBanner('tandaTerimaHonor')}
          <div className="print-sheet spj-doc bg-white border border-slate-300 shadow-xs rounded-lg px-6 py-7 sm:px-[16mm] sm:py-[14mm] max-w-[210mm] mx-auto text-[10.5pt]">
            <div className="text-center border-b-2 border-black pb-3 mb-4">
              <div className="text-[12.5pt] font-bold uppercase tracking-[0.04em]">
                DAFTAR PENERIMAAN HONORARIUM
              </div>
              <div className="text-[11pt] font-bold uppercase mt-0.5">
                {schoolProfile.namaSekolah}
              </div>
            </div>

            <table className="w-full text-[10pt] mb-4 leading-[1.45]">
              <tbody>
                <tr>
                  <td className="w-32 py-0.5 align-top">Nama Kegiatan</td>
                  <td className="w-4 py-0.5 align-top">:</td>
                  <td className="py-0.5 font-bold">{trx.uraian}</td>
                </tr>
                <tr>
                  <td className="py-0.5 align-top">Hari / Tanggal</td>
                  <td className="py-0.5 align-top">:</td>
                  <td className="py-0.5">
                    {getNamaHari(tglPenerimaanBarang)}, {formatTanggalIndonesia(tglPenerimaanBarang)}
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5 align-top">Sumber Dana</td>
                  <td className="py-0.5 align-top">:</td>
                  <td className="py-0.5">
                    {sumberDanaLabel} (Tahun Anggaran {tahun}) · No. BPU: {trx.noBpu || '-'}
                  </td>
                </tr>
              </tbody>
            </table>

            <table className="w-full border-collapse border border-black text-[9.5pt] mb-6">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-black py-2 px-1.5 text-center w-9">No</th>
                  <th className="border border-black py-2 px-2 text-left">Nama</th>
                  <th className="border border-black py-2 px-2 text-right w-24">Nominal (Rp)</th>
                  <th className="border border-black py-2 px-1.5 text-center w-14">Volume</th>
                  <th className="border border-black py-2 px-2 text-right w-24">Jumlah (Rp)</th>
                  <th className="border border-black py-2 px-2 text-right w-22">Pajak (Rp)</th>
                  <th className="border border-black py-2 px-2 text-right w-26">
                    Terima Bersih (Rp)
                  </th>
                  <th className="border border-black py-2 px-2 text-center w-28">Tanda Tangan</th>
                </tr>
              </thead>
              <tbody>
                {(honorPeserta.length > 0
                  ? honorPeserta
                  : [
                      {
                        id: 'h_fb',
                        nama: trx.penerima,
                        jabatan: 'Penerima Honorarium',
                        jumlahJamHari: 1,
                        tarif: trx.totalBruto,
                        bruto: trx.totalBruto,
                        pph21: trx.pajak.pph21,
                        netto: trx.totalBruto - trx.pajak.pph21,
                      },
                    ]
                ).map((p, idx) => (
                  <tr key={p.id}>
                    <td className="border border-black py-2.5 px-1.5 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-black py-2.5 px-2">
                      <div className="font-semibold">{p.nama}</div>
                      {p.jabatan && <div className="text-[8.5pt] text-slate-700">{p.jabatan}</div>}
                    </td>
                    <td className="border border-black py-2.5 px-2 text-right tabular-nums">
                      {formatAngka(p.tarif ?? 0)}
                    </td>
                    <td className="border border-black py-2.5 px-1.5 text-center tabular-nums">
                      {p.jumlahJamHari ?? 1}
                    </td>
                    <td className="border border-black py-2.5 px-2 text-right tabular-nums">
                      {formatAngka(p.bruto ?? 0)}
                    </td>
                    <td className="border border-black py-2.5 px-2 text-right tabular-nums">
                      {formatAngka(p.pph21 ?? 0)}
                    </td>
                    <td className="border border-black py-2.5 px-2 text-right font-bold tabular-nums">
                      {formatAngka(p.netto ?? 0)}
                    </td>
                    <td className="border border-black py-2.5 px-2 text-left tabular-nums">
                      {idx + 1}. ............
                    </td>
                  </tr>
                ))}
                <tr className="font-bold bg-slate-50">
                  <td colSpan={4} className="border border-black py-2 px-2 text-right">
                    JUMLAH TOTAL
                  </td>
                  <td className="border border-black py-2 px-2 text-right tabular-nums">
                    {formatAngka(
                      honorPeserta.length > 0
                        ? honorPeserta.reduce((a, b) => a + (b.bruto ?? 0), 0)
                        : trx.totalBruto
                    )}
                  </td>
                  <td className="border border-black py-2 px-2 text-right tabular-nums">
                    {formatAngka(
                      honorPeserta.length > 0
                        ? honorPeserta.reduce((a, b) => a + (b.pph21 ?? 0), 0)
                        : trx.pajak.pph21
                    )}
                  </td>
                  <td className="border border-black py-2 px-2 text-right tabular-nums">
                    {formatAngka(
                      honorPeserta.length > 0
                        ? honorPeserta.reduce((a, b) => a + (b.netto ?? 0), 0)
                        : trx.totalBruto - trx.pajak.pph21
                    )}
                  </td>
                  <td className="border border-black" />
                </tr>
              </tbody>
            </table>

            <div className="avoid-break grid grid-cols-2 gap-8 text-center text-[10.5pt]">
              <div>
                <div>Mengetahui / Setuju Dibayar,</div>
                <div>Kepala {schoolProfile.namaSekolah}</div>
                <div className="h-16" />
                <div className="font-bold underline">{schoolProfile.kepalaSekolahNama}</div>
                <div className="tabular-nums">NIP. {schoolProfile.kepalaSekolahNip}</div>
              </div>
              <div>
                <div>
                  {schoolProfile.kabupatenKota}, {formatTanggalIndonesia(tglPenerimaanBarang)}
                </div>
                <div>Bendahara Dana BOS</div>
                <div className="h-16" />
                <div className="font-bold underline">{schoolProfile.bendaharaNama}</div>
                <div className="tabular-nums">NIP. {schoolProfile.bendaharaNip}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. LAPORAN KEGIATAN OTOMATIS (Dengan Kop Sekolah, TTD Pelaksana saja) */}
      {effectiveLampiran.laporan &&
        (() => {
          const autoNarasi = generateOfflineLaporanNarasi({
            trx,
            schoolProfile,
            tahun,
            rkasItems,
          });
          return (
            <div
              className={`spj-page-break ${shouldShowOnScreen('laporan') ? '' : 'hidden print:block'}`}
            >
              {renderSheetBanner('laporan')}
              <div className="print-sheet spj-doc bg-white border border-slate-300 shadow-xs rounded-lg px-6 py-7 sm:px-[18mm] sm:py-[14mm] max-w-[210mm] mx-auto text-[11pt]">
                <KopSuratPrint profile={schoolProfile} />

                <div className="text-center mb-5">
                  <div className="text-[12pt] font-bold uppercase underline">
                    {trx.spjDetails.judulLaporan || autoNarasi.judulLaporan}
                  </div>
                  <div className="text-[10pt] mt-1">
                    {sumberDanaLabel} · Tahun Anggaran {tahun} · No. BPU: {trx.noBpu || '-'}
                  </div>
                </div>

                <div className="space-y-3.5 leading-[1.55] text-justify">
                  <div>
                    <div className="font-bold">I. Latar Belakang</div>
                    <p className="mt-1">
                      {trx.spjDetails.latarBelakang || autoNarasi.latarBelakang}
                    </p>
                  </div>

                  <div>
                    <div className="font-bold">II. Tujuan Kegiatan</div>
                    <p className="mt-1 whitespace-pre-line">
                      {trx.spjDetails.tujuanLaporan || autoNarasi.tujuanLaporan}
                    </p>
                  </div>

                  <div>
                    <div className="font-bold">III. Waktu dan Pelaksanaan</div>
                    <p className="mt-1">
                      {trx.spjDetails.pelaksanaanLaporan || autoNarasi.pelaksanaanLaporan}
                    </p>
                  </div>

                  <div>
                    <div className="font-bold">IV. Hasil yang Dicapai</div>
                    <p className="mt-1">
                      {trx.spjDetails.hasilLaporan || autoNarasi.hasilLaporan}
                    </p>
                  </div>

                  <div>
                    <div className="font-bold">V. Penutup</div>
                    <p className="mt-1">
                      {trx.spjDetails.penutupLaporan || autoNarasi.penutupLaporan}
                    </p>
                  </div>
                </div>

                <div className="avoid-break grid grid-cols-2 gap-8 text-center text-[10.5pt] mt-9">
                  <div>
                    <div>Mengetahui,</div>
                    <div>Kepala {schoolProfile.namaSekolah}</div>
                    <div className="h-16" />
                    <div className="font-bold underline">{schoolProfile.kepalaSekolahNama}</div>
                    <div className="tabular-nums">NIP. {schoolProfile.kepalaSekolahNip}</div>
                  </div>
                  <div>
                    <div>
                      {schoolProfile.kabupatenKota}, {formatTanggalIndonesia(tglPenerimaanBarang)}
                    </div>
                    <div>Pelaksana</div>
                    <div className="h-16" />
                    <div className="font-bold underline">{pelaksanaNama}</div>
                    <div className="tabular-nums">NIP. {pelaksanaNip}</div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
    </>
  );
};
