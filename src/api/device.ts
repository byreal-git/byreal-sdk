/** Public format marker shared with the CLI and CDN rules. */
const DEVICE_ID_MARKER = "aa762d";
const DEVICE_ID_CACHE = Symbol.for("byreal-sdk.byreal-device-id");
const DEVICE_ID_PATTERN = /^[0-9a-f]{7}-aa762d-[0-9a-f]{6}$/;

/**
 * One anonymous ID per JavaScript realm (process, browser page, or worker).
 * No hardware access or persistent storage. Separate realms get separate IDs.
 */
export function getRequestDeviceId(): string {
  const runtime = globalThis as typeof globalThis & { [key: symbol]: unknown };
  const cached = runtime[DEVICE_ID_CACHE];
  if (typeof cached === "string" && DEVICE_ID_PATTERN.test(cached)) return cached;

  let suffix: string;
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(7));
    suffix = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 13);
  } else {
    // Older runtimes without Web Crypto: this ID is only an association hint.
    suffix = Array.from({ length: 13 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  }

  const id = `${suffix.slice(0, 7)}-${DEVICE_ID_MARKER}-${suffix.slice(7)}`;
  runtime[DEVICE_ID_CACHE] = id;
  return id;
}
