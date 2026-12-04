"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { isItemActive, NAV_ITEMS, type NavItem, type NavLink } from "@/lib/nav";

/**
 * Desktop sidebar. The active item gets a gray pill and a brand-purple icon.
 * Trips is a group: its label stays put and its three pages (Plan a trip,
 * Saved plans, Drive history) are always listed under it. Rendered inside
 * `app/(app)/layout.tsx`.
 */
export function SidebarNav() {
  return <SidebarNavLinks pathname={usePathname()} />;
}

/**
 * The links themselves. `pathname` is null in the Suspense fallback the layout
 * renders while the URL isn't known yet (prerendering a dynamic route), so no
 * item is highlighted until it streams in.
 */
export function SidebarNavLinks({ pathname }: { pathname: string | null }) {
  const main = NAV_ITEMS.filter((item) => !item.secondary);
  const secondary = NAV_ITEMS.filter((item) => item.secondary);
  return (
    <nav aria-label="Primary" className="flex flex-1 flex-col justify-between gap-1 p-3">
      <ul className="flex flex-col gap-0.5">
        {main.map((item) =>
          item.children ? (
            <SidebarGroup key={item.label} item={item} pathname={pathname} />
          ) : (
            <SidebarLink key={item.href} item={item} active={isItemActive(pathname, item)} />
          ),
        )}
      </ul>
      <ul className="flex flex-col gap-0.5">
        {secondary.map((item) => (
          <SidebarLink key={item.href} item={item} active={isItemActive(pathname, item)} />
        ))}
      </ul>
    </nav>
  );
}

const rowClass = "flex min-h-8 items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm";

function SidebarGroup({ item, pathname }: { item: NavItem; pathname: string | null }) {
  const Icon = item.icon;
  const inGroup = isItemActive(pathname, item);
  const id = `nav-group-${item.label.toLowerCase()}`;
  return (
    <li className="pb-1">
      {/* A label, not a link: the pages under it are the destinations. */}
      <span
        id={id}
        className={cn(rowClass, inGroup ? "font-medium text-foreground" : "text-muted-foreground")}
      >
        <Icon
          aria-hidden
          className={cn("size-4 shrink-0", inGroup && "text-primary")}
          strokeWidth={inGroup ? 2.25 : 1.75}
        />
        {item.label}
      </span>
      <ul
        aria-labelledby={id}
        className="ml-[1.0625rem] flex flex-col gap-0.5 border-l border-border pl-2"
      >
        {item.children?.map((child) => (
          <SidebarLink
            key={child.href}
            item={child}
            active={isItemActive(pathname, child)}
            sub
          />
        ))}
      </ul>
    </li>
  );
}

function SidebarLink({ item, active, sub }: { item: NavLink; active: boolean; sub?: boolean }) {
  const Icon = item.icon;
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          rowClass,
          "transition-colors",
          sub && "gap-2",
          active
            ? "bg-accent font-medium text-foreground"
            : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
        )}
      >
        <Icon
          aria-hidden
          className={cn("shrink-0", sub ? "size-3.5" : "size-4", active && "text-primary")}
          strokeWidth={active ? 2.25 : 1.75}
        />
        <span>{item.label}</span>
      </Link>
    </li>
  );
}
