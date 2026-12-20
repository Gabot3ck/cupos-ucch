import type { ReactNode } from 'react';

const TRAZOS = {
  agenda: <path d="M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4" />,
  reloj: <path d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7v5l3 2" />,
  panel: <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />,
  recordatorio: <path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />,
  listo: <path d="M4 12l5 5L20 6" />,
  impedido: <path d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM6 18L18 6" />,
  alerta: <path d="M12 4l9 16H3zM12 10v4M12 17v.5" />,
  persona: <path d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21a8 8 0 0 1 16 0" />,
  completo: <path d="M2 13l4 4L15 7M11 16l1 1L22 7" />,
  ausente: <path d="M10 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM3 21a7 7 0 0 1 11-5.7M16 16l5 5M21 16l-5 5" />,
  mas: <path d="M5 12h.01M12 12h.01M19 12h.01" className="stroke-[3]" />,
  cerrar: <path d="M6 6l12 12M18 6L6 18" />,
  compartir: <path d="M9 15l6-6M10 6l2-2a4 4 0 0 1 6 6l-2 2M14 18l-2 2a4 4 0 0 1-6-6l2-2" />,
} as const satisfies Record<string, ReactNode>;

export type NombreIcono = keyof typeof TRAZOS;

/** Siempre acompaña a un texto, por eso se oculta a los lectores de pantalla. */
export const Icono = ({ nombre, className = 'size-5' }: { nombre: NombreIcono; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={`shrink-0 fill-none stroke-current stroke-[1.8] ${className}`}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {TRAZOS[nombre]}
  </svg>
);
