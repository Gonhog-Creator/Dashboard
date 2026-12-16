"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Binary,
  Calendar,
  FileText,
  FlaskConical,
  GitBranch,
  HeartPulse,
  Home,
  ListTodo,
  MessageSquare,
  Rocket,
  Settings,
  Swords,
  Telescope,
  Timer,
  Users,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Today", icon: Home },
  { href: "/astro", label: "Astro", icon: Telescope },
  { href: "/science", label: "Science Labs", icon: FlaskConical },
  { href: "/finance", label: "Finance", icon: Wallet },
  { href: "/fitness", label: "Fitness", icon: HeartPulse },
  { href: "/people", label: "People", icon: Users },
  { href: "/coc", label: "Clash", icon: Swords },
  { href: "/calendar", label: "Calendar", icon: Calendar },
  { href: "/tasks", label: "Tasks", icon: ListTodo },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/github", label: "GitHub", icon: GitBranch },
  { href: "/jobs", label: "Jobs", icon: Timer },
  { href: "/enigma", label: "Enigma", icon: Binary },
  { href: "/rockets", label: "Rockets", icon: Rocket },
  { href: "/settings", label: "Settings", icon: Settings },
];

function useScienceUnseen() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/science/unseen")
        .then((r) => r.json())
        .then((d) => alive && setCount(d.count ?? 0))
        .catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    window.addEventListener("science:seen", load);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener("science:seen", load);
    };
  }, []);
  return count;
}

function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      fill="none"
    >
      <path
        d="M12 4 21 20H3L12 4Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M12 11 16.6 19H7.4L12 11Z" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const scienceUnseen = useScienceUnseen();
  return (
    <aside className="sticky top-0 z-40 h-screen w-16 md:w-56 shrink-0 border-r border-sidebar-border bg-sidebar flex flex-col">
      <div className="flex items-center gap-2.5 px-4 md:px-4 h-14 border-b border-sidebar-border">
        <BrandMark className="size-5 text-primary shrink-0" />
        <span className="hidden md:block font-semibold text-sm tracking-tight">
          Command Center
        </span>
      </div>
      <nav className="flex-1 py-3 flex flex-col gap-1 px-2">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              title={label}
              className={cn(
                "relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors",
                "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring",
                active &&
                  "aether-nav-active text-sidebar-foreground font-medium hover:bg-none"
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="hidden md:block">{label}</span>
              {href === "/science" && scienceUnseen > 0 && (
                <span
                  className={cn(
                    "absolute top-1 right-1 md:static md:ml-auto",
                    "min-w-4 h-4 px-1 rounded-full",
                    "bg-aether-success text-[#030508]",
                    "text-[10px] font-semibold leading-4 text-center",
                    "shadow-[0_0_6px_rgba(85,214,165,0.45)]"
                  )}
                >
                  {scienceUnseen > 99 ? "99+" : scienceUnseen}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
