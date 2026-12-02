"use client";

import { useCallback, useEffect, useState } from "react";
import {
  countOffline,
  flushOfflineQueue,
  listOfflineQueue,
  type OfflineItem,
} from "@/lib/offline-queue";

export function CampoSyncBar() {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [items, setItems] = useState<OfflineItem[]>([]);

  const refresh = useCallback(async () => {
    try {
      setPending(await countOffline());
      setItems(await listOfflineQueue());
    } catch {
      setPending(0);
      setItems([]);
    }
  }, []);

  const syncNow = useCallback(async () => {
    setSyncing(true);
    setMsg("Sincronizando…");
    try {
      const r = await flushOfflineQueue();
      setMsg(
        `Sync ${r.synced} ok · ${r.failed} fail · quedan ${r.remaining}`,
      );
      await refresh();
    } finally {
      setSyncing(false);
    }
  }, [refresh]);

  useEffect(() => {
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    void refresh();
    const onOnline = () => {
      setOnline(true);
      void refresh().then(() => void syncNow());
    };
    const onOffline = () => setOnline(false);
    const onQueue = () => void refresh();
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("sp-offline-queue", onQueue);
    const t = setInterval(() => void refresh(), 10_000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("sp-offline-queue", onQueue);
      clearInterval(t);
    };
  }, [refresh, syncNow]);

  if (online && pending === 0 && !msg) return null;

  return (
    <div
      className={`sticky top-0 z-20 border-b px-3 py-2 text-xs ${
        online
          ? pending > 0
            ? "bg-sky-50 border-sky-200 text-sky-900"
            : "bg-emerald-50 border-emerald-200 text-emerald-900"
          : "bg-amber-50 border-amber-300 text-amber-950"
      }`}
    >
      <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
        <div>
          <p className="font-medium">
            {online ? "En línea" : "Sin red (modo offline)"}
            {pending > 0 ? ` · cola ${pending}` : ""}
          </p>
          {msg && <p className="opacity-80">{msg}</p>}
          {items[0]?.lastError && (
            <p className="text-red-700 truncate">Último error: {items[0].lastError}</p>
          )}
        </div>
        {pending > 0 && (
          <button
            type="button"
            disabled={syncing || !online}
            onClick={() => void syncNow()}
            className="shrink-0 underline disabled:opacity-40"
          >
            {syncing ? "Sync…" : "Sincronizar"}
          </button>
        )}
      </div>
    </div>
  );
}
