"use client";

/**
 * PluginsTab — Phase 1 plugin management UI
 * Self-contained: only React + lucide-react, no extra dependencies.
 * Talks to /api/plugins (GET ?action=list, POST { action, name }).
 */

import { useCallback, useEffect, useState } from "react";
import { X, Plug, Search, Loader2, AlertTriangle, Trash2, RefreshCw } from "lucide-react";

type PluginStatus =
  | "installing"
  | "installed"
  | "enabling"
  | "enabled"
  | "disabling"
  | "disabled"
  | "error";

interface InstalledPlugin {
  id?: string;
  manifest: {
    name: string;
    displayName: string;
    version: string;
    description: string;
    author?: { name?: string };
    categories?: string[];
  };
  status: PluginStatus;
  error?: string;
  source?: string;
}

export function PluginsTab({ onClose }: { onClose: () => void }) {
  const [plugins, setPlugins] = useState<InstalledPlugin[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const res = await fetch("/api/plugins?action=list");
      const data = await res.json().catch(() => ({}));
      setPlugins(Array.isArray(data.plugins) ? data.plugins : []);
      if (!res.ok) setNotice(data.error ?? "Could not load plugins.");
    } catch {
      setNotice("Could not reach the plugin API yet.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function act(action: "enable" | "disable" | "uninstall", name: string) {
    if (action === "uninstall" && !window.confirm(`Uninstall ${name}? This cannot be undone.`)) {
      return;
    }
    setBusy(name);
    setNotice(null);
    try {
      const res = await fetch("/api/plugins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.error ?? `${action} failed.`);
        return;
      }
      await load();
    } catch {
      setNotice(`${action} failed — network error.`);
    } finally {
      setBusy(null);
    }
  }

  const visible = plugins.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.manifest.name.toLowerCase().includes(q) ||
      p.manifest.displayName.toLowerCase().includes(q) ||
      p.manifest.description.toLowerCase().includes(q)
    );
  });

  function statusStyle(status: PluginStatus) {
    if (status === "enabled") return "bg-green-500/10 text-green-400 border-green-500/30";
    if (status === "error") return "bg-red-500/10 text-red-400 border-red-500/30";
    return "bg-edge/40 text-ink-muted border-edge";
  }

  return (
    <div
      className="fixed inset-0 z-[110] flex justify-end bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="h-full w-full max-w-md overflow-y-auto border-l border-edge bg-panel"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-edge bg-panel px-5 py-4">
          <div className="flex items-center gap-2">
            <Plug className="h-4 w-4 text-cyan" />
            <h2 className="font-display text-sm font-black uppercase tracking-tight text-ink">
              Plugins
            </h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={load}
              className="rounded-full p-2 text-ink-faint transition hover:bg-void hover:text-ink"
              aria-label="Refresh plugins"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="rounded-full p-2 text-ink-faint transition hover:bg-void hover:text-ink"
              aria-label="Close plugins"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="px-5 pt-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search installed plugins..."
              className="w-full rounded-lg border border-edge bg-void/50 py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint focus:border-cyan/50 focus:outline-none"
            />
          </div>
        </div>

        {notice && (
          <div className="mx-5 mt-4 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* List */}
        <div className="space-y-3 p-5">
          {loading ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-cyan" />
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-xl border border-dashed border-edge px-4 py-10 text-center">
              <Plug className="mx-auto mb-2 h-6 w-6 text-ink-faint" />
              <p className="text-sm text-ink-muted">
                {plugins.length === 0
                  ? "No plugins installed yet."
                  : "No plugins match your search."}
              </p>
              <p className="mt-1 text-[11px] text-ink-faint">
                Local plugins are loaded from a plugin folder that contains a plugin.json manifest.
              </p>
            </div>
          ) : (
            visible.map((plugin) => {
              const isEnabled = plugin.status === "enabled";
              const isBusy = busy === plugin.manifest.name;
              return (
                <div
                  key={plugin.manifest.name}
                  className="rounded-xl border border-edge bg-void/40 p-4 transition hover:border-cyan/30"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-sm font-bold text-ink">
                          {plugin.manifest.displayName}
                        </h3>
                        <span className="text-[10px] text-ink-faint">
                          v{plugin.manifest.version}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusStyle(
                            plugin.status
                          )}`}
                        >
                          {plugin.status}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-ink-muted">
                        {plugin.manifest.description}
                      </p>
                      {plugin.manifest.author?.name && (
                        <p className="mt-1 text-[10px] text-ink-faint">
                          by {plugin.manifest.author.name}
                        </p>
                      )}
                      {plugin.error && (
                        <p className="mt-2 text-[11px] text-red-400">{plugin.error}</p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      onClick={() => act(isEnabled ? "disable" : "enable", plugin.manifest.name)}
                      disabled={isBusy || plugin.status === "error"}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                        isEnabled
                          ? "border border-edge text-ink-muted hover:text-ink"
                          : "bg-cyan text-void hover:bg-cyan-dim"
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isEnabled ? (
                        "Disable"
                      ) : (
                        "Enable"
                      )}
                    </button>

                    <button
                      onClick={() => act("uninstall", plugin.manifest.name)}
                      disabled={isBusy}
                      className="flex items-center gap-1 rounded-lg border border-edge px-3 py-1.5 text-xs font-bold text-ink-muted transition hover:border-red-500/40 hover:text-red-400 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Uninstall
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}