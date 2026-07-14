import React from "react";
import { BookOpen, Search, Bookmark, History, Sparkles } from "lucide-react";

interface NavbarProps {
  currentView: "explore" | "library" | "details" | "reader";
  onViewChange: (view: "explore" | "library") => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
}

export default function Navbar({
  currentView,
  onViewChange,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800 bg-slate-950/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        
        {/* Logo */}
        <div 
          onClick={() => onViewChange("explore")} 
          className="flex cursor-pointer items-center gap-2.5 transition active:scale-95"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 shadow-lg shadow-emerald-500/20">
            <Sparkles className="h-5.5 w-5.5 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
              AI Manga Reader
            </span>
            <span className="hidden text-[10px] font-mono text-emerald-400 sm:block">
              GEMINI COGNITIVE OCR
            </span>
          </div>
        </div>

        {/* Search Bar - only visible or focusable in explore mode */}
        <form onSubmit={onSearchSubmit} className="relative mx-4 hidden max-w-md flex-1 sm:block">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="h-4 w-4 text-slate-400" />
          </div>
          <input
            type="search"
            placeholder="البحث عن المانجا والمانهوا..."
            dir="rtl"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full rounded-full border border-slate-800 bg-slate-900 py-1.5 pr-4 pl-10 text-sm text-slate-100 placeholder-slate-500 outline-none ring-offset-slate-950 transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
          />
        </form>

        {/* Action Tabs */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => onViewChange("explore")}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
              currentView === "explore"
                ? "bg-slate-900 text-emerald-400"
                : "text-slate-400 hover:bg-slate-900/50 hover:text-white"
            }`}
          >
            <BookOpen className="h-4.5 w-4.5" />
            <span className="hidden sm:inline">الرئيسية</span>
          </button>

          <button
            onClick={() => onViewChange("library")}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
              currentView === "library"
                ? "bg-slate-900 text-emerald-400"
                : "text-slate-400 hover:bg-slate-900/50 hover:text-white"
            }`}
          >
            <Bookmark className="h-4.5 w-4.5" />
            <span className="hidden sm:inline">مكتبتي</span>
          </button>
        </div>

      </div>
    </header>
  );
}
