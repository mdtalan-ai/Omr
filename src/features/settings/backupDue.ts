/** A backup reminder shows after 14 days without one (counting from your first real entry). */
export const BACKUP_EVERY_DAYS = 14

export function backupDue(lastBackupAt: number | undefined, firstEntryAt: number | undefined): boolean {
  const since = lastBackupAt ?? firstEntryAt
  if (!since) return false
  return Date.now() - since > BACKUP_EVERY_DAYS * 86_400_000
}
