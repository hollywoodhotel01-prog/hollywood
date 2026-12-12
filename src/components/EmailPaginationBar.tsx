"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface EmailPaginationBarProps {
  totalItems: number;
  pageSize?: number;
  currentPage: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function paginateSlice<T>(items: T[], currentPage: number, pageSize = 5): {
  items: T[];
  safePage: number;
  totalPages: number;
  start: number;
  end: number;
} {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (safePage - 1) * pageSize;
  const end = Math.min(start + pageSize, items.length);
  return {
    items: items.slice(start, start + pageSize),
    safePage,
    totalPages,
    start,
    end,
  };
}

/**
 * Email-style compact pagination bar: `1–5 of 24  [<] [>]`.
 */
export default function EmailPaginationBar({
  totalItems,
  pageSize = 5,
  currentPage,
  onPageChange,
  className = "",
}: EmailPaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (safePage - 1) * pageSize;
  const end = Math.min(start + pageSize, totalItems);

  return (
    <div
      className={`inline-flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold text-gray-600 ${className}`}
    >
      <span className="tabular-nums whitespace-nowrap">
        {totalItems === 0 ? "0 of 0" : `${start + 1}–${end} of ${totalItems}`}
      </span>
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          title="Newer bookings"
          aria-label="Newer bookings"
          className="p-1 rounded-lg hover:bg-gray-100 text-black disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          title="Previous bookings"
          aria-label="Previous bookings"
          className="p-1 rounded-lg hover:bg-gray-100 text-black disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
