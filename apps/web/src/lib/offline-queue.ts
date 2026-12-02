/**
 * Cola offline campo (IndexedDB) — fotos / cierres / evidencias.
 * Solo browser; no importar desde server components.
 */

const DB_NAME = "sp_campo_offline";
const STORE = "queue";
const DB_VERSION = 1;

export type OfflineKind =
  | "jornada_abrir"
  | "jornada_cerrar"
  | "evidencia"
  | "solicitar_cierre";

export type OfflineItem = {
  id: string;
  kind: OfflineKind;
  token: string;
  url: string;
  fields: Record<string, string>;
  fileName: string;
  fileMime: string;
  fileBuffer: ArrayBuffer;
  createdAt: number;
  retries: number;
  lastError?: string;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    const req = fn(store);
    tx.oncomplete = () => resolve(req ? (req as IDBRequest<T>).result : undefined);
    tx.onerror = () => reject(tx.error);
    if (req) {
      req.onerror = () => reject(req.error);
    }
  });
}

export async function enqueueOffline(
  item: Omit<OfflineItem, "id" | "createdAt" | "retries">,
): Promise<OfflineItem> {
  const full: OfflineItem = {
    ...item,
    id: `off_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
    retries: 0,
  };
  await withStore("readwrite", (store) => store.put(full));
  return full;
}

export async function listOfflineQueue(): Promise<OfflineItem[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => {
      const rows = (req.result as OfflineItem[]).sort((a, b) => a.createdAt - b.createdAt);
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function removeOffline(id: string) {
  await withStore("readwrite", (store) => store.delete(id));
}

export async function updateOffline(item: OfflineItem) {
  await withStore("readwrite", (store) => store.put(item));
}

export async function countOffline(): Promise<number> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function isProbablyOffline(err?: unknown) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  if (err instanceof TypeError) return true;
  return false;
}

export async function blobToBuffer(blob: Blob): Promise<ArrayBuffer> {
  return blob.arrayBuffer();
}

/** Reconstruye FormData y hace POST; elimina de cola si OK */
export async function flushOfflineQueue(opts?: {
  onProgress?: (done: number, total: number, item: OfflineItem) => void;
}): Promise<{ synced: number; failed: number; remaining: number }> {
  const items = await listOfflineQueue();
  let synced = 0;
  let failed = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    opts?.onProgress?.(i, items.length, item);
    try {
      const fd = new FormData();
      for (const [k, v] of Object.entries(item.fields)) fd.append(k, v);
      const file = new File([item.fileBuffer], item.fileName, {
        type: item.fileMime || "image/jpeg",
      });
      // campo foto / foto0
      if (item.kind === "solicitar_cierre") fd.append("foto0", file);
      else fd.append("foto", file);

      const res = await fetch(item.url, { method: "POST", body: fd });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        item.retries += 1;
        item.lastError = data.error ?? `HTTP ${res.status}`;
        await updateOffline(item);
        failed += 1;
        continue;
      }
      await removeOffline(item.id);
      synced += 1;
    } catch (e) {
      item.retries += 1;
      item.lastError = e instanceof Error ? e.message : "network";
      await updateOffline(item);
      failed += 1;
    }
  }

  const remaining = await countOffline();
  return { synced, failed, remaining };
}

export async function postOrEnqueue(opts: {
  kind: OfflineKind;
  token: string;
  url: string;
  fields: Record<string, string>;
  blob: Blob;
  fileName: string;
}): Promise<{ queued: boolean; response?: Response; data?: unknown }> {
  const tryOnline = typeof navigator === "undefined" || navigator.onLine;

  if (tryOnline) {
    try {
      const fd = new FormData();
      for (const [k, v] of Object.entries(opts.fields)) fd.append(k, v);
      fd.append(
        opts.kind === "solicitar_cierre" ? "foto0" : "foto",
        opts.blob,
        opts.fileName,
      );
      const res = await fetch(opts.url, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (res.ok) return { queued: false, response: res, data };
      // errores de negocio no van a cola
      return { queued: false, response: res, data };
    } catch (e) {
      if (!isProbablyOffline(e)) throw e;
    }
  }

  const fileBuffer = await blobToBuffer(opts.blob);
  await enqueueOffline({
    kind: opts.kind,
    token: opts.token,
    url: opts.url,
    fields: opts.fields,
    fileName: opts.fileName,
    fileMime: opts.blob.type || "image/jpeg",
    fileBuffer,
  });
  return { queued: true };
}
