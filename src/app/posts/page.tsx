"use client";

import { useEffect, useState, useCallback } from "react";
import { Check, X, Save } from "lucide-react";
import { PlatformBadge, StatusBadge, DetectorChip } from "@/components/ui";

interface Post {
  id: string;
  platform: string;
  body: string;
  status: string;
}
interface Trigger {
  id: string;
  asset: string;
  detector: string;
  headline: string;
  createdAt: string;
  chartUrl: string | null;
  posts: Post[];
}

export default function PostsPage() {
  const [triggers, setTriggers] = useState<Trigger[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<"pending" | "all">("pending");

  const load = useCallback(async () => {
    const r = await fetch("/api/triggers?limit=100", { cache: "no-store" });
    const d: Trigger[] = await r.json();
    setTriggers(d);
    const map: Record<string, string> = {};
    d.forEach((t) => t.posts.forEach((p) => (map[p.id] = p.body)));
    setDrafts(map);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (id: string, action: string, body?: string) => {
    await fetch(`/api/posts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, body }),
    });
    await load();
  };

  const visible = triggers
    .map((t) => ({
      ...t,
      posts: t.posts.filter((p) => (filter === "pending" ? p.status === "draft" : true)),
    }))
    .filter((t) => t.posts.length > 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-2xl font-bold">Draft posts</h1>
        <div className="flex gap-2">
          <button
            className={`btn ${filter === "pending" ? "btn-accent" : ""}`}
            onClick={() => setFilter("pending")}
          >
            Pending
          </button>
          <button
            className={`btn ${filter === "all" ? "btn-accent" : ""}`}
            onClick={() => setFilter("all")}
          >
            All
          </button>
        </div>
      </div>
      <p className="text-sm mb-6" style={{ color: "var(--muted)" }}>
        Review and approve. Approving with auto-post off marks the post approved (awaiting publish).
      </p>

      {visible.length === 0 ? (
        <div className="panel p-6 text-center" style={{ color: "var(--muted)" }}>
          Nothing to review.
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((t) => (
            <div key={t.id} className="panel p-4">
              <div className="flex items-center gap-2 mb-3">
                <span className="font-semibold">{t.asset}</span>
                <DetectorChip detector={t.detector} />
                <span className="text-xs" style={{ color: "var(--muted)" }}>
                  {t.headline}
                </span>
              </div>
              {t.chartUrl && (
                <div className="mb-3">
                  <div className="overline mb-1">Attached social card</div>
                  <a href={t.chartUrl} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={t.chartUrl}
                      alt={`${t.asset} card`}
                      className="rounded-xl w-full"
                      style={{ border: "1px solid var(--border)", maxWidth: 520 }}
                    />
                  </a>
                </div>
              )}
              <div className="grid md:grid-cols-3 gap-3">
                {t.posts.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-lg p-3"
                    style={{ background: "var(--panel2)", border: "1px solid var(--border)" }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <PlatformBadge platform={p.platform} />
                      <StatusBadge status={p.status} />
                    </div>
                    <textarea
                      value={drafts[p.id] ?? p.body}
                      onChange={(e) => setDrafts((s) => ({ ...s, [p.id]: e.target.value }))}
                      rows={7}
                      className="w-full text-sm p-2 rounded"
                      style={{
                        background: "var(--bg)",
                        border: "1px solid var(--border)",
                        color: "var(--text)",
                        resize: "vertical",
                      }}
                      disabled={p.status !== "draft"}
                    />
                    {p.status === "draft" && (
                      <div className="flex gap-2 mt-2">
                        <button className="btn btn-green" onClick={() => act(p.id, "approve", drafts[p.id])}>
                          <Check size={13} style={{ display: "inline" }} /> Approve
                        </button>
                        <button className="btn" onClick={() => act(p.id, "edit", drafts[p.id])}>
                          <Save size={13} style={{ display: "inline" }} /> Save
                        </button>
                        <button className="btn" onClick={() => act(p.id, "reject")}>
                          <X size={13} style={{ display: "inline" }} /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
