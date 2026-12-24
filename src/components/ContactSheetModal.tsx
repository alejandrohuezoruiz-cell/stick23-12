import React from 'react';
import { Download, X, CheckCircle2 } from 'lucide-react';

interface ContactSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  sheetData: {
    dataUrl: string;
    frameCount: number;
    totalFrames: number;
    duration: number;
  } | null;
  filmTitle: string;
}

const QA_CHECKLIST = [
  'Nuevo plano cada 1.5–2.8s; cámara en movimiento continuo',
  'Mister Stick #11131a con altura 4.5H y ojos proporcionados (~26%)',
  'Sombra recortada real en el suelo y oclusión por objetos 3D',
  'Subtítulos de 1 palabra (Poppins 800, trazo negro) en altura 70%',
  'Contorno de tinta selectivo solo en personajes y props clave',
];

export const ContactSheetModal: React.FC<ContactSheetModalProps> = ({
  isOpen,
  onClose,
  sheetData,
  filmTitle,
}) => {
  if (!isOpen || !sheetData) return null;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = sheetData.dataUrl;
    a.download = `qa-contact-sheet-${filmTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Hoja de Contacto QA"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#282e3e] bg-[#141720] text-[#f4f5f7]">
        <div className="flex items-center justify-between border-b border-[#232836] px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold">Hoja de Contacto QA</h2>
            <p className="text-xs text-[#9aa3b5] tabular-nums">
              {sheetData.frameCount} tomas muestreadas · {sheetData.totalFrames} frames totales · {sheetData.duration.toFixed(1)}s
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 rounded-lg bg-[#ffd84a] px-4 py-2 text-xs font-semibold text-[#11131a] transition-colors hover:bg-[#ffe275] whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              Descargar PNG
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar hoja de contacto"
              className="rounded-lg border border-[#2c3345] p-2 text-[#cbd2e0] transition-colors hover:bg-[#1e2330]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 overflow-y-auto p-6 lg:grid-cols-[1fr_280px]">
          <div className="overflow-hidden rounded-lg border border-[#232836] bg-[#0b0d12]">
            <img
              src={sheetData.dataUrl}
              alt="Grilla de cuadros QA"
              className="h-auto w-full object-contain"
            />
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-[#f4f5f7]">Lista de verificación visual</h3>
            <ul className="space-y-3 text-xs text-[#b3bac9]">
              {QA_CHECKLIST.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4caf50]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
