type ReferenceKind = "fixture" | "gameplay";
export function referenceDirectory(kind: ReferenceKind, root?: string): string;
export function referenceFilePath(kind: ReferenceKind, id: string, root?: string): string;
export function listReferenceIds(kind: ReferenceKind, root?: string): Promise<string[]>;
export function readReferenceFile(kind: ReferenceKind, id: string, root?: string): Promise<Record<string, unknown>>;
