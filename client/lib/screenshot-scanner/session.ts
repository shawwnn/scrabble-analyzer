import type { BrowserScanResult } from "./browser";

let scan: BrowserScanResult | null = null;
export function getScan(): BrowserScanResult | null { return scan; }
export function setScan(value: BrowserScanResult | null): void { scan = value; }
