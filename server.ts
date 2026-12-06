import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY belum dikonfigurasi pada Secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "5mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/generate-report", async (req, res) => {
    try {
      const {
        schoolName,
        schoolAddress,
        tahunAnggaran,
        sumberDana,
        judulKegiatan,
        tanggal,
        noBpu,
        penerima,
        totalBruto,
        items,
        peserta,
        catatanTambahan,
        kodeRkas,
      } = req.body ?? {};

      if (!judulKegiatan) {
        res.status(400).json({ error: "Judul atau uraian kegiatan wajib diisi." });
        return;
      }

      const ai = getGeminiClient();

      const itemListText =
        Array.isArray(items) && items.length > 0
          ? items
              .slice(0, 35)
              .map(
                (it: { namaBarang?: string; volume?: number; satuan?: string; jumlah?: number }, i: number) =>
                  `${i + 1}. ${it.namaBarang ?? "-"} (${it.volume ?? 1} ${it.satuan ?? "unit"})`
              )
              .join("\n")
          : "Tidak ada rincian barang khusus.";

      const pesertaText =
        Array.isArray(peserta) && peserta.length > 0
          ? `${peserta.length} orang peserta/penerima (${peserta
              .slice(0, 10)
              .map((p: { nama?: string; jabatan?: string }) => `${p.nama ?? "-"} - ${p.jabatan ?? ""}`)
              .join(", ")})`
          : "Tim pengelola/pelaksana sekolah.";

      const prompt = `Buatkan narasi Laporan Pertanggungjawaban (SPJ) Kegiatan Dana BOS resmi dalam Bahasa Indonesia baku untuk arsip administrasi sekolah Indonesia.

Data Administrasi:
- Nama Sekolah: ${schoolName || "Sekolah Dasar / Menengah"}
- Alamat: ${schoolAddress || "-"}
- Tahun Anggaran: ${tahunAnggaran || "2026"}
- Sumber Dana: ${sumberDana || "BOS Reguler"}
- Kode/Kegiatan RKAS: ${kodeRkas || "-"}
- Uraian/Judul Kegiatan: ${judulKegiatan}
- Tanggal Pelaksanaan/Transaksi: ${tanggal || "-"}
- Nomor BPU: ${noBpu || "Tanpa BPU"}
- Penyedia / Pihak Terkait: ${penerima || "-"}
- Total Nilai Anggaran: Rp ${Number(totalBruto || 0).toLocaleString("id-ID")}
- Daftar Barang / Kebutuhan (${Array.isArray(items) ? items.length : 0} item):
${itemListText}
- Pelaksana / Peserta: ${pesertaText}
- Catatan Tambahan dari Bendahara: ${catatanTambahan || "-"}

Tuliskan narasi yang formal, jelas, akuntabel, sesuai petunjuk teknis (Juknis) BOS Kemendikbudristek, siap cetak pada lembar laporan resmi sekolah. Hindari penggunaan markdown atau simbol bintang.`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction:
            "Anda adalah staf ahli tata usaha dan pelaporan administrasi dana BOS sekolah Indonesia. Hasilkan JSON terstruktur dengan 5 bagian laporan resmi yang ringkas, padat, formal, dan siap cetak.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              judulLaporan: {
                type: Type.STRING,
                description: "Judul formal laporan kegiatan BOS.",
              },
              latarBelakang: {
                type: Type.STRING,
                description: "Paragraf latar belakang pentingnya pelaksanaan kegiatan/pengadaan ini (2-3 kalimat).",
              },
              tujuan: {
                type: Type.STRING,
                description: "Tujuan pelaksanaan kegiatan/pengadaan secara terukur (2-3 kalimat atau poin bernomor).",
              },
              pelaksanaan: {
                type: Type.STRING,
                description: "Uraian waktu, tempat, mekanisme pelaksanaan, dan pemanfaatan barang/kegiatan (2-4 kalimat).",
              },
              hasil: {
                type: Type.STRING,
                description: "Hasil dan manfaat nyata yang dicapai bagi mutu layanan pendidikan sekolah (2-3 kalimat).",
              },
              penutup: {
                type: Type.STRING,
                description: "Kalimat penutup pertanggungjawaban resmi dan harapan tindak lanjut (2 kalimat).",
              },
            },
            required: ["judulLaporan", "latarBelakang", "tujuan", "pelaksanaan", "hasil", "penutup"],
          },
        },
      });

      const rawText = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawText);
      res.json({ report: parsed });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Gagal menghasilkan laporan dengan AI.";
      console.error("Error generating BOS report:", error);
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
