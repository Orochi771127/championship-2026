// DOM-only download of a complete snapshot validated by the injected app seam.
// No storage access, game-state capture, save scheduling, or import here.
export function downloadSaveBackup(exportValidated, { doc = globalThis.document,
  urls = globalThis.URL, BlobClass = globalThis.Blob, defer = globalThis.setTimeout } = {}) {
  let url;
  try {
    const backup = exportValidated?.();
    if (!backup?.text || !['pending', 'stored'].includes(backup.backupSource)) throw new Error('NO_VALIDATED_BACKUP');
    url = urls.createObjectURL(new BlobClass([backup.text], { type: 'application/json' }));
    const link = doc.createElement('a');
    link.href = url;
    link.download = backup.backupSource === 'pending' ? 'championship-recovery.json' : 'championship-backup.json';
    doc.body.append(link);
    try { link.click(); } finally { link.remove(); }
    return { ok: true, key: backup.backupSource === 'pending' ? 'BACKUP_PENDING_READY' : 'BACKUP_STORED_READY' };
  } catch {
    return { ok: false, key: 'BACKUP_FAILED' };
  } finally {
    // The existing download cleanup delay gives the browser time to open it.
    if (url) defer(() => urls.revokeObjectURL(url), 1000);
  }
}

/** Explicit local download; no upload or access to the game save. */
export function downloadRuntimeDiagnostics(exportText, {doc=globalThis.document,urls=globalThis.URL,
  BlobClass=globalThis.Blob,defer=globalThis.setTimeout}={}) {
  let url;
  try {
    const text=exportText();
    if(typeof text!=='string')throw new Error('NO_DIAGNOSTIC_TEXT');
    url=urls.createObjectURL(new BlobClass([text],{type:'application/json'}));
    const link=doc.createElement('a');link.href=url;link.download='championship-runtime-diagnostics.json';
    doc.body.append(link);try{link.click();}finally{link.remove();}
    return {ok:true,key:'DIAGNOSTIC_READY'};
  }catch{return {ok:false,key:'DIAGNOSTIC_FAILED'};}
  finally{if(url)defer(()=>urls.revokeObjectURL(url),1000);}
}

/**
 * Phase 01 (2026-12-15): read a local backup JSON file chosen by the player,
 * bounded to the canonical 64 KiB save budget before any JSON parsing runs.
 * Pure file reader: no storage access or state mutation here.
 */
export async function readSaveBackupText(file, { maxBytes = 64 * 1024 } = {}) {
  if (!file || typeof file !== 'object') return { ok: false, key: 'BACKUP_IMPORT_READ_FAILED' };
  const size = Number(file.size);
  if (Number.isFinite(size) && size > maxBytes) return { ok: false, key: 'BACKUP_IMPORT_TOO_LARGE' };
  try {
    let text;
    if (typeof file.text === 'function') {
      text = await file.text();
    } else if (typeof globalThis.FileReader === 'function') {
      text = await new Promise((resolve, reject) => {
        const reader = new globalThis.FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('FILE_READ_ERROR'));
        reader.readAsText(file, 'utf-8');
      });
    } else {
      return { ok: false, key: 'BACKUP_IMPORT_READ_FAILED' };
    }
    if (typeof text !== 'string' || text.length === 0) return { ok: false, key: 'BACKUP_IMPORT_INVALID' };
    if (new TextEncoder().encode(text).length > maxBytes) return { ok: false, key: 'BACKUP_IMPORT_TOO_LARGE' };
    return { ok: true, text };
  } catch {
    return { ok: false, key: 'BACKUP_IMPORT_READ_FAILED' };
  }
}
