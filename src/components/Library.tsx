import React, { useState, useEffect } from "react";
import { Manga } from "../types";
import { Bookmark, Clock, BookOpen, AlertCircle, Trash2, ArrowLeftRight } from "lucide-react";

interface LibraryProps {
  onSelectManga: (mangaId: string) => void;
}

interface HistoryItem {
  mangaId: string;
  mangaTitle: string;
  mangaCover: string | null;
  chapterId: string;
  chapterNumber: string;
  pageIndex: number;
  timestamp: number;
}

export default function Library({ onSelectManga }: LibraryProps) {
  const [bookmarks, setBookmarks] = useState<Manga[]>([]);
  const [historyList, setHistoryList] = useState<HistoryItem[]>([]);
  const [activeTab, setActiveTab] = useState<"bookmarks" | "history">("bookmarks");

  useEffect(() => {
    // Fetch bookmarks
    const savedBookmarks = JSON.parse(localStorage.getItem("manga_bookmarks") || "[]");
    setBookmarks(savedBookmarks);

    // Fetch history progress
    const savedHistory = JSON.parse(localStorage.getItem("manga_history") || "{}");
    const historyItems: HistoryItem[] = [];

    // We can augment history with cached titles/covers
    // Since history has mangaId, chapterId, chapterNumber, pageIndex, etc., we can format them
    for (const [mangaId, item] of Object.entries(savedHistory) as [string, any][]) {
      // Find manga title/cover in bookmarks to display nicely
      const matchedManga = savedBookmarks.find((b: Manga) => b.id === mangaId);
      
      historyItems.push({
        mangaId,
        mangaTitle: matchedManga?.title || `مانجا ID: ${mangaId.substring(0, 8)}`,
        mangaCover: matchedManga?.coverUrl || null,
        chapterId: item.chapterId,
        chapterNumber: item.chapterNumber,
        pageIndex: item.pageIndex || 0,
        timestamp: item.timestamp || Date.now(),
      });
    }

    // Sort by timestamp desc
    historyItems.sort((a, b) => b.timestamp - a.timestamp);
    setHistoryList(historyItems);

  }, []);

  // Clear single history item
  const clearHistoryItem = (mangaId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const savedHistory = JSON.parse(localStorage.getItem("manga_history") || "{}");
    delete savedHistory[mangaId];
    localStorage.setItem("manga_history", JSON.stringify(savedHistory));

    setHistoryList((prev) => prev.filter((item) => item.mangaId !== mangaId));
  };

  // Clear single bookmark
  const removeBookmark = (mangaId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const savedBookmarks = JSON.parse(localStorage.getItem("manga_bookmarks") || "[]");
    const updated = savedBookmarks.filter((b: Manga) => b.id !== mangaId);
    localStorage.setItem("manga_bookmarks", JSON.stringify(updated));
    setBookmarks(updated);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8" dir="rtl">
      
      {/* View Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-900 pb-6 mb-8">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white tracking-tight sm:text-3xl">
            مكتبتك الشخصية
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            تتبع المانجا المفضلة لديك وسجل فصولك المقروءة ومتابعة التقدم.
          </p>
        </div>

        {/* Tab Selector */}
        <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab("bookmarks")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
              activeTab === "bookmarks"
                ? "bg-slate-800 text-emerald-400 font-extrabold"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Bookmark className="h-4 w-4" />
            <span>المفضلة ({bookmarks.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("history")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
              activeTab === "history"
                ? "bg-slate-800 text-emerald-400 font-extrabold"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>تاريخ القراءة ({historyList.length})</span>
          </button>
        </div>
      </div>

      {/* Bookmarks Tab Content */}
      {activeTab === "bookmarks" && (
        <>
          {bookmarks.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {bookmarks.map((manga) => {
                const imageUrl = manga.coverUrl 
                  ? `/api/proxy-image?url=${encodeURIComponent(manga.coverUrl)}`
                  : "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=400&q=80";

                return (
                  <div
                    key={manga.id}
                    onClick={() => onSelectManga(manga.id)}
                    className="group relative flex cursor-pointer flex-col overflow-hidden rounded-xl bg-slate-900 border border-slate-800 transition hover:-translate-y-1 hover:border-slate-700"
                  >
                    <div className="relative aspect-[3/4] w-full overflow-hidden bg-slate-950">
                      <img
                        src={imageUrl}
                        alt={manga.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent opacity-80" />
                      
                      {/* Trash action */}
                      <button
                        onClick={(e) => removeBookmark(manga.id, e)}
                        className="absolute top-2 left-2 flex h-7 w-7 items-center justify-center rounded-lg bg-red-950/80 border border-red-900/30 text-red-400 hover:bg-red-500 hover:text-white backdrop-blur-md opacity-0 group-hover:opacity-100 transition duration-200"
                        title="إزالة من المفضلة"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="p-3 text-right">
                      <span className="font-mono text-[9px] text-emerald-400">{manga.author}</span>
                      <h3 className="line-clamp-2 font-display text-xs font-bold text-white group-hover:text-emerald-400 transition-colors">
                        {manga.title}
                      </h3>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-800 p-16 text-center text-slate-500">
              <Bookmark className="mx-auto h-12 w-12 text-slate-600 mb-4" />
              <h3 className="font-display text-base font-bold text-slate-400">مكتبتك فارغة</h3>
              <p className="mt-2 text-xs text-slate-500 max-w-sm mx-auto">
                لم تقم بإضافة أي مانجا للمفضلة حتى الآن. تصفح الصفحة الرئيسية واضغط "إضافة للمكتبة" لحفظها هنا.
              </p>
            </div>
          )}
        </>
      )}

      {/* History Tab Content */}
      {activeTab === "history" && (
        <>
          {historyList.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {historyList.map((item) => {
                const imageUrl = item.mangaCover 
                  ? `/api/proxy-image?url=${encodeURIComponent(item.mangaCover)}`
                  : "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=100&q=80";

                return (
                  <div
                    key={item.mangaId}
                    onClick={() => onSelectManga(item.mangaId)}
                    className="group relative flex cursor-pointer items-center gap-4 rounded-xl border border-slate-850 bg-slate-900/60 p-3.5 transition duration-200 hover:-translate-y-0.5 hover:border-slate-700 hover:bg-slate-900"
                  >
                    {/* Tiny Cover Art */}
                    <div className="h-16 w-12 flex-shrink-0 overflow-hidden rounded bg-slate-950">
                      <img
                        src={imageUrl}
                        alt={item.mangaTitle}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>

                    {/* Progress Detail */}
                    <div className="flex-1 flex flex-col justify-between text-right">
                      <div>
                        <h4 className="font-display text-sm font-bold text-white line-clamp-1 group-hover:text-emerald-400 transition-colors">
                          {item.mangaTitle}
                        </h4>
                        <div className="mt-1.5 flex items-center gap-1.5 font-mono text-xs text-slate-400">
                          <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
                          <span>وصلت إلى: الفصل {item.chapterNumber}</span>
                          <span className="text-[10px] text-slate-500">(صفحة {item.pageIndex + 1})</span>
                        </div>
                      </div>

                      <span className="mt-2 text-[10px] text-slate-500 font-mono">
                        آخر قراءة: {new Date(item.timestamp).toLocaleDateString("ar-EG", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "numeric"
                        })}
                      </span>
                    </div>

                    {/* Delete entry action */}
                    <button
                      onClick={(e) => clearHistoryItem(item.mangaId, e)}
                      className="absolute top-2 left-2 flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-red-950/30 hover:text-red-400 opacity-0 group-hover:opacity-100 transition"
                      title="حذف من السجل"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-800 p-16 text-center text-slate-500">
              <Clock className="mx-auto h-12 w-12 text-slate-600 mb-4" />
              <h3 className="font-display text-base font-bold text-slate-400">سجل القراءة فارغ</h3>
              <p className="mt-2 text-xs text-slate-500 max-w-sm mx-auto">
                لا توجد مانجا مقروءة حالياً. عند تصفحك لأي فصل وقراءته، سيظهر سجلك وتقدمك الحالي هنا تلقائياً.
              </p>
            </div>
          )}
        </>
      )}

    </div>
  );
}
