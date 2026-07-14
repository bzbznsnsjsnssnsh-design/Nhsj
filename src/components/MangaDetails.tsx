import React, { useState, useEffect } from "react";
import { Manga, Chapter } from "../types";
import { 
  ArrowLeft, Bookmark, BookmarkCheck, Star, Clock, ListOrdered, 
  Search, Calendar, Globe, BookOpen, AlertCircle, Loader2, RefreshCw 
} from "lucide-react";

interface MangaDetailsProps {
  mangaId: string;
  onBack: () => void;
  onReadChapter: (chapter: Chapter) => void;
}

export default function MangaDetails({ mangaId, onBack, onReadChapter }: MangaDetailsProps) {
  const [manga, setManga] = useState<Manga | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isBookmarked, setIsBookmarked] = useState<boolean>(false);
  const [chapterSearch, setChapterSearch] = useState<string>("");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("all");
  const [lastReadChapterId, setLastReadChapterId] = useState<string | null>(null);

  // Fetch manga details and chapters
  useEffect(() => {
    let active = true;

    async function fetchDetails() {
      try {
        setLoading(true);
        setError(null);

        // Fetch details
        const detailsRes = await fetch(`/api/manga/details/${mangaId}`);
        if (!detailsRes.ok) throw new Error("فشل في تحميل تفاصيل المانجا");
        const detailsData = await detailsRes.json();
        
        if (!active) return;
        setManga(detailsData.manga);

        // Fetch chapters
        const chaptersRes = await fetch(`/api/manga/chapters/${mangaId}`);
        if (!chaptersRes.ok) throw new Error("فشل في تحميل الفصول");
        const chaptersData = await chaptersRes.json();

        if (!active) return;
        setChapters(chaptersData.chapters || []);

        // Check if bookmarked
        const bookmarks = JSON.parse(localStorage.getItem("manga_bookmarks") || "[]");
        setIsBookmarked(bookmarks.some((b: any) => b.id === mangaId));

        // Get last read chapter
        const readHistory = JSON.parse(localStorage.getItem("manga_history") || "{}");
        if (readHistory[mangaId]) {
          setLastReadChapterId(readHistory[mangaId].chapterId);
        }

      } catch (err: any) {
        if (active) setError(err.message || "حدث خطأ غير متوقع");
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchDetails();

    return () => {
      active = false;
    };
  }, [mangaId]);

  // Handle bookmark toggle
  const toggleBookmark = () => {
    if (!manga) return;
    const bookmarks = JSON.parse(localStorage.getItem("manga_bookmarks") || "[]");
    let updated;
    if (isBookmarked) {
      updated = bookmarks.filter((b: any) => b.id !== manga.id);
      setIsBookmarked(false);
    } else {
      updated = [...bookmarks, manga];
      setIsBookmarked(true);
    }
    localStorage.setItem("manga_bookmarks", JSON.stringify(updated));
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-slate-400">
        <Loader2 className="h-10 w-10 animate-spin text-emerald-400" />
        <p className="font-mono text-sm">جاري تحميل المانجا والقصة والفصول...</p>
      </div>
    );
  }

  if (error || !manga) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-red-900/30 bg-red-950/10 p-6 text-center text-slate-200">
        <AlertCircle className="mx-auto h-12 w-12 text-red-500" />
        <h3 className="mt-4 font-display text-lg font-bold">خطأ في التحميل</h3>
        <p className="mt-2 text-sm text-slate-400">{error || "تعذر العثور على المانجا المطلوبة."}</p>
        <button
          onClick={onBack}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium hover:bg-slate-800 transition"
        >
          <ArrowLeft className="h-4 w-4" />
          العودة للرئيسية
        </button>
      </div>
    );
  }

  // Filter Chapters
  const filteredChapters = chapters.filter((ch) => {
    const matchesSearch = 
      ch.title.toLowerCase().includes(chapterSearch.toLowerCase()) ||
      ch.chapter.includes(chapterSearch);
    
    const matchesLang = selectedLanguage === "all" || ch.language === selectedLanguage;

    return matchesSearch && matchesLang;
  });

  // Unique Languages in Chapters
  const languages = Array.from(new Set(chapters.map((ch) => ch.language))) as string[];

  const firstChapter = chapters[0];
  const lastReadChapter = chapters.find((ch) => ch.id === lastReadChapterId);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8" dir="rtl">
      
      {/* Back Button */}
      <button
        onClick={onBack}
        className="mb-8 inline-flex items-center gap-2 rounded-xl bg-slate-900 border border-slate-800/80 px-4 py-2 text-sm font-medium text-slate-300 hover:text-white hover:border-slate-700 transition active:scale-95"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>العودة للرئيسية</span>
      </button>

      {/* Hero Section */}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-4 lg:gap-12">
        
        {/* Cover Art Image */}
        <div className="md:col-span-1">
          <div className="sticky top-24 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl">
            <img
              src={manga.coverUrl ? `/api/proxy-image?url=${encodeURIComponent(manga.coverUrl)}` : "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=400&q=80"}
              alt={manga.title}
              referrerPolicy="no-referrer"
              className="aspect-[3/4] w-full object-cover"
            />
          </div>
        </div>

        {/* Info Column */}
        <div className="md:col-span-3 flex flex-col justify-between">
          <div>
            {/* Title / Meta */}
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="font-mono text-xs font-semibold text-emerald-400">
                  {manga.author}
                </span>
                <h1 className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3.5xl tracking-tight">
                  {manga.title}
                </h1>
              </div>

              {/* Bookmark Toggle */}
              <button
                onClick={toggleBookmark}
                className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition duration-200 active:scale-95 ${
                  isBookmarked
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                    : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white"
                }`}
              >
                {isBookmarked ? (
                  <>
                    <BookmarkCheck className="h-4.5 w-4.5" />
                    <span>مضاف للمكتبة</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="h-4.5 w-4.5" />
                    <span>إضافة للمكتبة</span>
                  </>
                )}
              </button>
            </div>

            {/* Quick Specs */}
            <div className="mt-6 flex flex-wrap gap-4 text-xs text-slate-400">
              <span className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5">
                <Clock className="h-4 w-4 text-slate-500" />
                <span className="text-slate-300">الحالة:</span>
                <span className="font-bold text-white">
                  {manga.status === "ongoing" ? "مستمر" : manga.status === "completed" ? "مكتمل" : manga.status}
                </span>
              </span>

              {manga.year && (
                <span className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5">
                  <Calendar className="h-4 w-4 text-slate-500" />
                  <span className="text-slate-300">سنة الإنتاج:</span>
                  <span className="font-bold text-white">{manga.year}</span>
                </span>
              )}

              <span className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5">
                <Globe className="h-4 w-4 text-slate-500" />
                <span className="text-slate-300">اللغة الأصلية:</span>
                <span className="font-bold text-white uppercase">{manga.originalLanguage}</span>
              </span>
            </div>

            {/* Tags */}
            <div className="mt-6 flex flex-wrap gap-2">
              {manga.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-slate-900 border border-slate-850 px-3 py-1 text-xs font-medium text-slate-300 hover:border-slate-700 transition"
                >
                  {tag}
                </span>
              ))}
            </div>

            {/* Description */}
            <div className="mt-8">
              <h3 className="font-display text-base font-bold text-slate-200">القصة والنبذة</h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-400 whitespace-pre-line max-w-3xl">
                {manga.description}
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="mt-10 flex flex-wrap gap-4 border-t border-slate-900 pt-6">
            {lastReadChapter ? (
              <button
                onClick={() => onReadChapter(lastReadChapter)}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 hover:opacity-90 transition active:scale-95"
              >
                <BookOpen className="h-5 w-5" />
                <span>متابعة القراءة: الفصل {lastReadChapter.chapter}</span>
              </button>
            ) : firstChapter ? (
              <button
                onClick={() => onReadChapter(firstChapter)}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 hover:opacity-90 transition active:scale-95"
              >
                <BookOpen className="h-5 w-5" />
                <span>قراءة الفصل الأول</span>
              </button>
            ) : null}
          </div>

        </div>
      </div>

      {/* Chapters Feed Section */}
      <div className="mt-16 border-t border-slate-900 pt-12">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 border border-slate-850">
              <ListOrdered className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">الفصول المتاحة</h2>
              <p className="font-mono text-xs text-slate-500">{chapters.length} فصول منشورة</p>
            </div>
          </div>

          {/* Search and Filters */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Lang Filter */}
            {languages.length > 1 && (
              <select
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 outline-none focus:border-emerald-500"
              >
                <option value="all">كل اللغات ({languages.length})</option>
                {languages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang.toUpperCase() === "EN" ? "English" : lang.toUpperCase() === "AR" ? "العربية" : lang}
                  </option>
                ))}
              </select>
            )}

            {/* Search Input */}
            <div className="relative flex-1 sm:w-64 sm:flex-initial">
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                <Search className="h-4 w-4 text-slate-500" />
              </div>
              <input
                type="text"
                placeholder="رقم الفصل أو الاسم..."
                value={chapterSearch}
                onChange={(e) => setChapterSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-900 py-2 pr-9 pl-4 text-xs text-slate-200 outline-none transition focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Chapters list layout */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredChapters.length > 0 ? (
            filteredChapters.map((ch) => {
              const isRead = ch.id === lastReadChapterId;
              return (
                <div
                  key={ch.id}
                  onClick={() => onReadChapter(ch)}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 transition duration-200 hover:-translate-y-0.5 active:scale-98 ${
                    isRead
                      ? "bg-slate-950/40 border-emerald-500/20 hover:border-emerald-500/40"
                      : "bg-slate-900/60 border-slate-850 hover:border-slate-700 hover:bg-slate-900"
                  }`}
                >
                  <div className="flex flex-col gap-1.5 text-right">
                    <span className="font-display text-sm font-bold text-slate-100 line-clamp-1">
                      الفصل {ch.chapter}: {ch.title}
                    </span>
                    <span className="flex items-center gap-2 font-mono text-[10px] text-slate-500">
                      <span>بواسطة: {ch.groupName}</span>
                    </span>
                  </div>

                  <div className="flex flex-col items-end gap-1.5">
                    <span className="rounded bg-slate-800/80 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      {ch.language.toUpperCase()}
                    </span>
                    {isRead && (
                      <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-emerald-400">
                        مكتمل
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-800 p-12 text-center text-slate-500">
              <p className="text-sm">لم يتم العثور على أي فصول تطابق البحث.</p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
