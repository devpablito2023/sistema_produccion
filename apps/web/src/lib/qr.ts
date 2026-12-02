import QRCode from "qrcode";

export function trabajoCampoUrl(qrToken: string, origin?: string) {
  const base = origin ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3015";
  return `${base.replace(/\/$/, "")}/t/${qrToken}`;
}

export async function generateQrDataUrl(text: string) {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 280,
    color: { dark: "#1c1917", light: "#ffffff" },
  });
}

/** Añade banda “COPIA · reimpresión” sobre el QR (SVG data URL) */
export async function watermarkQrCopia(
  qrDataUrl: string,
  label = "COPIA · REIMPRESIÓN",
): Promise<string> {
  const safeLabel = label.replace(/[<>&]/g, "");
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="360" viewBox="0 0 320 360">
  <rect width="320" height="360" fill="#ffffff"/>
  <image href="${qrDataUrl}" x="20" y="20" width="280" height="280"/>
  <rect x="0" y="300" width="320" height="60" fill="#1c1917"/>
  <text x="160" y="336" text-anchor="middle" fill="#fafaf9" font-family="Arial,sans-serif" font-size="15" font-weight="700">${safeLabel}</text>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
