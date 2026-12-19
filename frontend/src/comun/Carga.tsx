export const Carga = ({ texto = 'Cargando…' }: { texto?: string }) => (
  <p role="status" className="flex items-center gap-3 py-6 text-texto-2">
    <span aria-hidden="true" className="size-5 animate-spin rounded-full border-2 border-lila border-t-morado" />
    {texto}
  </p>
);
