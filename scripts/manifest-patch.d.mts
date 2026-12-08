export const NO_BACKUP_ATTRS: ReadonlyArray<readonly [string, string]>;
export function disableBackup(manifest: string): { text: string; changed: boolean };
