import React from 'react';
import { SchoolProfile } from '../../types/bos';

interface KopSuratPrintProps {
  profile: SchoolProfile;
}

export const KopSuratPrint: React.FC<KopSuratPrintProps> = ({ profile }) => {
  return (
    <header className="spj-doc mb-5 text-black">
      <div className="flex items-center justify-between gap-3 pb-2 border-b-[3px] border-black">
        <div className="w-[68px] h-[68px] flex items-center justify-center shrink-0">
          {profile.logoKiri && (
            <img
              src={profile.logoKiri}
              alt="Logo Instansi"
              referrerPolicy="no-referrer"
              className="max-w-full max-h-full object-contain"
            />
          )}
        </div>

        <div className="flex-1 text-center leading-[1.25] px-1">
          {profile.kopBaris1 && (
            <div className="text-[11.5pt] font-bold tracking-[0.03em] uppercase">{profile.kopBaris1}</div>
          )}
          {profile.kopBaris2 && (
            <div className="text-[12.5pt] font-bold tracking-[0.03em] uppercase">{profile.kopBaris2}</div>
          )}
          <div className="text-[14.5pt] font-bold tracking-[0.04em] uppercase mt-0.5">{profile.namaSekolah}</div>
          <div className="text-[9.5pt] mt-0.5">
            {profile.alamat}
            {profile.kodePos ? ` Kode Pos ${profile.kodePos}` : ''}
          </div>
          <div className="text-[9pt]">
            NPSN: {profile.npsn || '-'}
            {profile.telepon ? ` | Telp. ${profile.telepon}` : ''}
            {profile.email ? ` | Email: ${profile.email}` : ''}
          </div>
        </div>

        <div className="w-[68px] h-[68px] flex items-center justify-center shrink-0">
          {profile.logoKanan && (
            <img
              src={profile.logoKanan}
              alt="Logo Sekolah"
              referrerPolicy="no-referrer"
              className="max-w-full max-h-full object-contain"
            />
          )}
        </div>
      </div>
      <div className="border-b border-black mt-[2px]" />
    </header>
  );
};
