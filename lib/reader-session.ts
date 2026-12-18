import { createHmac, timingSafeEqual } from "node:crypto";

export const readerCookie = "catalog-reader";
export const lifetime = 8 * 60 * 60;

export function signReader(expiry: number, secret: string) {
  const mac = createHmac("sha256", secret).update("catalog-reader:v1:" + expiry).digest("hex");
  return expiry + "." + mac;
}

export function validReader(value?: string, secret = process.env.ADMIN_PASSWORD) {
  if (!secret || !value || !/^\d{13}\.[a-f0-9]{64}$/.test(value)) return false;
  const expiry = Number(value.slice(0, 13));
  return expiry > Date.now() && timingSafeEqual(Buffer.from(value), Buffer.from(signReader(expiry, secret)));
}
