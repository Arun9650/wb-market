"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Bell, FileImage, SlidersHorizontal } from "lucide-react";

const NAV = [
  { href: "/", label: "Overview", icon: Activity },
  { href: "/triggers", label: "Triggers", icon: Bell },
  { href: "/posts", label: "Draft posts", icon: FileImage },
  { href: "/automations", label: "Automations", icon: SlidersHorizontal },
];

const SIDEBAR_W = 300;

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div style={{ minHeight: "100vh" }}>
      {/* Fixed sidebar (abby nav-vertical = 300px) */}
      <aside
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: SIDEBAR_W,
          height: "100vh",
          background: "var(--paper)",
          borderRight: "1px solid var(--border)",
          display: "flex",
          flexDirection: "column",
          zIndex: 20,
        }}
      >
        <div className="flex items-center gap-2 px-6" style={{ height: 72 }}>
          <span style={{ color: "var(--accent)", fontSize: 24 }}>◆</span>
          <div>
            <div className="font-bold leading-tight" style={{ letterSpacing: "-0.01em" }}>
              WhiteBeard
            </div>
            <div className="overline" style={{ fontSize: 10 }}>
              Market Trigger
            </div>
          </div>
        </div>

        <nav className="px-4 mt-2 flex flex-col gap-1 flex-1">
          {NAV.map((n) => {
            const active = pathname === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                className="flex items-center gap-3 px-3 rounded-lg text-sm font-semibold"
                style={{
                  height: 44,
                  color: active ? "var(--accent)" : "var(--muted)",
                  background: active ? "rgba(0,206,255,0.10)" : "transparent",
                }}
              >
                <n.icon size={18} />
                {n.label}
              </Link>
            );
          })}
        </nav>

        <div className="px-4 pb-5">
          <div
            className="rounded-xl p-3"
            style={{ background: "var(--neutral)", border: "1px solid var(--border)" }}
          >
            <div className="overline">Posting mode</div>
            <div className="text-sm font-semibold mt-1" style={{ color: "var(--accent)" }}>
              Draft + approve
            </div>
            <div className="text-xs mt-1" style={{ color: "var(--muted)" }}>
              Auto-post stubbed
            </div>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div style={{ marginLeft: SIDEBAR_W }}>
        {/* Sticky blur header */}
        <header
          style={{
            position: "sticky",
            top: 0,
            height: 64,
            zIndex: 10,
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            padding: "0 40px",
            backdropFilter: "blur(8px)",
            background: "rgba(7,9,13,0.8)",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div className="flex items-center gap-2 text-xs" style={{ color: "var(--muted)" }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                background: "var(--green)",
                display: "inline-block",
                boxShadow: "0 0 8px var(--green)",
              }}
            />
            Engine connected · abby-prod-v2
          </div>
        </header>

        <main style={{ padding: "24px 40px 64px", maxWidth: 1320 }}>{children}</main>
      </div>
    </div>
  );
}
