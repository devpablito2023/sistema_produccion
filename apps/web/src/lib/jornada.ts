const TZ = process.env.JORNADA_TZ ?? "America/Lima";
const HORA_INICIO = Number(process.env.JORNADA_HORA_INICIO ?? 6);
const HORA_FIN = Number(process.env.JORNADA_HORA_FIN ?? 22);

/** Fecha calendario YYYY-MM-DD en zona de patio */
export function fechaEnTz(date = new Date(), tz = TZ): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function parseFechaOnly(yyyyMmDd: string): Date {
  const [y, m, d] = yyyyMmDd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function horaActualEnTz(date = new Date(), tz = TZ): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    hour12: false,
  }).formatToParts(date);
  return Number(parts.find((p) => p.type === "hour")?.value ?? "0");
}

export function ventanaJornadaAbierta(date = new Date()) {
  const h = horaActualEnTz(date);
  return {
    ok: h >= HORA_INICIO && h < HORA_FIN,
    hora: h,
    desde: HORA_INICIO,
    hasta: HORA_FIN,
    tz: TZ,
  };
}

export function jornadaConfig() {
  return { tz: TZ, horaInicio: HORA_INICIO, horaFin: HORA_FIN };
}

/** Permite override de fecha solo en desarrollo o si env lo habilita */
export function resolveFechaOperativa(override?: string | null): string {
  const allow =
    process.env.NODE_ENV !== "production" ||
    process.env.ALLOW_JORNADA_DATE_OVERRIDE === "true";
  if (override && allow && /^\d{4}-\d{2}-\d{2}$/.test(override)) {
    return override;
  }
  return fechaEnTz();
}
