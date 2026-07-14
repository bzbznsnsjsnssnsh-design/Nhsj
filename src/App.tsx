import React, { useState, useEffect, useRef } from "react";
import Navbar from "./components/Navbar";
import ReaderPage from "./components/ReaderPage";
import Library from "./components/Library";
import JSZip from "jszip";
import { saveLocalManga, getAllLocalMangas, deleteLocalManga, LocalManga } from "./lib/db";
import { TARGET_LANGUAGES, Language } from "./types";
import { 
  Sparkles, Loader2, BookOpen, Trash2, ArrowLeft, ArrowRight,
  Plus, Upload, FileText, FolderArchive, Image as ImageIcon,
  CheckCircle, ChevronLeft, ChevronRight, Bookmark, HelpCircle,
  Clock, Check
} from "lucide-react";

// Dynamically load PDF.js from a CDN for robust client-side PDF rendering
const loadPdfJS = (): Promise<any> => {
  return new Promise((resolve, reject) => {
    if ((window as any).pdfjsLib) {
      resolve((window as any).pdfjsLib);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.min.js";
    script.onload = () => {
      const pdfjsLib = (window as any).pdfjsLib;
      pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js";
      resolve(pdfjsLib);
    };
    script.onerror = () => reject(new Error("Failed to load PDF.js from CDN"));
    document.head.appendChild(script);
  });
};

export default function App() {
  const [currentView, setCurrentView] = useState<"explore" | "library" | "reader">("explore");
  
  // Local Upload states
  const [activeUploadTab, setActiveUploadTab] = useState<"zip" | "pdf" | "images">("zip");
  const [customTitle, setCustomTitle] = useState<string>("");
  const [uploadedPages, setUploadedPages] = useState<string[]>([]);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [extractionStatus, setExtractionStatus] = useState<string>("");
  
  // IndexedDB custom manga library
  const [localMangas, setLocalMangas] = useState<LocalManga[]>([]);
  const [targetLang, setTargetLang] = useState<Language>(TARGET_LANGUAGES[0]); // Default to Arabic

  // Reader Selection state
  const [selectedChapter, setSelectedChapter] = useState<{
    id: string;
    title: string;
    chapter: string;
    pages?: string[];
    isLocal?: boolean;
  } | null>(null);
  const [selectedMangaId, setSelectedMangaId] = useState<string | null>(null);

  // Load local manga list on mount
  const loadLocalLibrary = async () => {
    const list = await getAllLocalMangas();
    setLocalMangas(list);
  };

  useEffect(() => {
    loadLocalLibrary();
  }, []);

  // Handle Drag-And-Drop / File selection for ZIP files
  const handleZipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsExtracting(true);
      setExtractionStatus("جاري قراءة ملف الـ ZIP واستخراج الصفحات...");
      
      const zip = new JSZip();
      const loadedZip = await zip.loadAsync(file);
      const filePromises: { name: string; promise: Promise<string> }[] = [];

      loadedZip.forEach((relativePath, zipEntry) => {
        // Support common image extensions
        if (!zipEntry.dir && /\.(png|jpe?g|webp|gif|bmp)$/i.test(zipEntry.name)) {
          const promise = zipEntry.async("base64").then((base64) => {
            const ext = zipEntry.name.split(".").pop() || "jpeg";
            const mime = ext === "jpg" ? "jpeg" : ext.toLowerCase();
            return `data:image/${mime};base64,${base64}`;
          });
          filePromises.push({ name: zipEntry.name, promise });
        }
      });

      if (filePromises.length === 0) {
        throw new Error("لم يتم العثور على أي ملفات صور صالحة داخل ملف الـ ZIP!");
      }

      setExtractionStatus(`تم العثور على ${filePromises.length} صفحة. جاري التحميل...`);
      const extractedFiles = await Promise.all(
        filePromises.map(async (item) => ({
          name: item.name,
          dataUrl: await item.promise,
        }))
      );

      // Natural alphanumeric sort of files to preserve page order
      extractedFiles.sort((a, b) => 
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
      );

      setUploadedPages(extractedFiles.map((f) => f.dataUrl));
      
      // Auto fill title from file name
      const nameWithoutExt = file.name.replace(/\.[^/.]+$/, "");
      setCustomTitle(nameWithoutExt);

    } catch (error: any) {
      console.error("ZIP Error:", error);
      alert(error.message || "فشل استخراج ملف الـ ZIP. تأكد من سلامة الملف وصيغة الصور داخله.");
    } finally {
      setIsExtracting(false);
      setExtractionStatus("");
    }
  };

  // Handle Drag-And-Drop / File selection for PDF files
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsExtracting(true);
      setExtractionStatus("جاري تحميل أستوديو الـ PDF الذكي...");
      const pdfjsLib = await loadPdfJS();

      setExtractionStatus("جاري فك تشفير مستند الـ PDF وتحليله...");
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const numPages = pdf.numPages;
      const pagesList: string[] = [];

      for (let i = 1; i <= numPages; i++) {
        setExtractionStatus(`جاري تحويل ومعالجة الصفحة ${i} من أصل ${numPages}...`);
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 }); // Use high quality scale
        
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (context) {
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvasContext: context, viewport }).promise;
          const dataUrl = canvas.toDataURL("image/jpeg", 0.85); // Compress lightly for speed and memory
          pagesList.push(dataUrl);
        }
      }

      if (pagesList.length === 0) {
        throw new Error("فشل تحويل صفحات الـ PDF إلى صور صالحة.");
      }

      setUploadedPages(pagesList);
      
      // Auto fill title from file name
      const nameWithoutExt = file.name.replace(/\.[^/.]+$/, "");
      setCustomTitle(nameWithoutExt);

    } catch (error: any) {
      console.error("PDF Error:", error);
      alert(error.message || "فشل معالجة مستند الـ PDF. يرجى محاولة ملف آخر.");
    } finally {
      setIsExtracting(false);
      setExtractionStatus("");
    }
  };

  // Handle Drag-And-Drop / File selection for manual image select
  const handleImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    try {
      setIsExtracting(true);
      setExtractionStatus("جاري قراءة الصور المحددة...");

      const promises = Array.from(files).map((file: File) => {
        return new Promise<{ name: string; dataUrl: string }>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            resolve({
              name: file.name,
              dataUrl: reader.result as string,
            });
          };
          reader.onerror = () => reject(new Error(`فشل قراءة الملف ${file.name}`));
          reader.readAsDataURL(file);
        });
      });

      const results = await Promise.all(promises);

      // Sort naturally by filename
      results.sort((a, b) => 
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
      );

      setUploadedPages((prev) => [...prev, ...results.map((r) => r.dataUrl)]);
      if (!customTitle) {
        setCustomTitle("مجموعة صفحات مخصصة");
      }
    } catch (error: any) {
      console.error("Images Error:", error);
      alert(error.message || "فشل قراءة الصور المحددة.");
    } finally {
      setIsExtracting(false);
      setExtractionStatus("");
    }
  };

  // Move page in custom pages list
  const movePage = (index: number, direction: "prev" | "next") => {
    if (direction === "prev" && index > 0) {
      const copy = [...uploadedPages];
      const temp = copy[index];
      copy[index] = copy[index - 1];
      copy[index - 1] = temp;
      setUploadedPages(copy);
    } else if (direction === "next" && index < uploadedPages.length - 1) {
      const copy = [...uploadedPages];
      const temp = copy[index];
      copy[index] = copy[index + 1];
      copy[index + 1] = temp;
      setUploadedPages(copy);
    }
  };

  // Delete page in custom pages list
  const deletePage = (index: number) => {
    setUploadedPages((prev) => prev.filter((_, i) => i !== index));
  };

  // Clear current active uploading manga session
  const clearActiveUpload = () => {
    setUploadedPages([]);
    setCustomTitle("");
  };

  // Launch Reader and automatically save to IndexedDB local database
  const startReading = async () => {
    if (uploadedPages.length === 0) {
      alert("يرجى رفع أو استخراج بعض صفحات المانغا أولاً!");
      return;
    }

    const finalTitle = customTitle.trim() || "مانغا مخصصة مرفوعة";
    const mangaId = `local-${Date.now()}`;

    // Create custom local manga record
    const newManga: LocalManga = {
      id: mangaId,
      title: finalTitle,
      coverUrl: uploadedPages[0], // First page as the thumbnail cover
      pages: uploadedPages,
      createdAt: Date.now(),
    };

    // Save to browser's high capacity IndexedDB
    await saveLocalManga(newManga);
    await loadLocalLibrary();

    // Prepare selection chapter for ReaderPage component
    setSelectedChapter({
      id: mangaId,
      title: finalTitle,
      chapter: "1",
      pages: uploadedPages,
      isLocal: true,
    });
    setSelectedMangaId(mangaId);
    setCurrentView("reader");
  };

  // Read saved local manga from the shelf
  const readSavedManga = (manga: LocalManga) => {
    setSelectedChapter({
      id: manga.id,
      title: manga.title,
      chapter: "1",
      pages: manga.pages,
      isLocal: true,
    });
    setSelectedMangaId(manga.id);
    setCurrentView("reader");
  };

  // Remove saved manga from IndexedDB
  const deleteSavedManga = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("هل أنت متأكد من حذف هذه المانغا نهائياً من ذاكرة المتصفح؟")) {
      await deleteLocalManga(id);
      await loadLocalLibrary();
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-100 selection:bg-emerald-500/30 selection:text-emerald-300">
      
      {/* Persistent Navigation header */}
      <Navbar
        currentView={currentView === "reader" ? "reader" : currentView}
        onViewChange={(view) => {
          setCurrentView(view === "explore" ? "explore" : "library");
        }}
        searchQuery=""
        onSearchChange={() => {}}
        onSearchSubmit={(e) => e.preventDefault()}
      />

      {/* Main Content Area */}
      <main className="pb-24">
        
        {currentView === "explore" && (
          <div>
            
            {/* Top Branding Section */}
            <div className="relative w-full h-[220px] sm:h-[280px] bg-slate-950 overflow-hidden flex items-center border-b border-slate-900/40">
              <div className="absolute inset-0 bg-cover bg-center opacity-15 scale-105" style={{ backgroundImage: `url('https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=1200&q=80')` }} />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/45 to-transparent" />
              
              <div className="absolute inset-0 flex items-center">
                <div className="mx-auto max-w-7xl w-full px-4 sm:px-6 lg:px-8 flex flex-col items-center text-center" dir="rtl">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 tracking-wider font-mono uppercase bg-emerald-500/10 px-3 py-1.5 rounded-full border border-emerald-500/20 mb-4 animate-pulse">
                    <Sparkles className="h-4 w-4" />
                    أستوديو ترجمة المانغا بالذكاء الاصطناعي الفوري
                  </span>

                  <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight drop-shadow-md">
                    مرحباً بك في <span className="bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">AI Manga Studio</span>
                  </h1>
                  
                  <p className="mt-3 text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
                    قم برفع صفحات المانغا المفضلة لديك كملف ZIP أو PDF أو صور يدوية مبعثرة، وسيقوم الذكاء الاصطناعي (Gemini OCR) بالتعرف على فقاعات المحادثة وترجمتها فوراً للغتك مع قارئ ناطق احترافي!
                  </p>
                </div>
              </div>
            </div>

            {/* Core Workspace & Studio Container */}
            <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" dir="rtl">
              
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Right: Studio upload form */}
                <div className="lg:col-span-8 bg-slate-900/40 border border-slate-900 p-6 rounded-2xl shadow-xl flex flex-col gap-6">
                  
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                        <Upload className="h-5 w-5" />
                      </div>
                      <h2 className="font-display text-lg font-bold text-white">استخراج ورفع صفحات جديدة</h2>
                    </div>
                    {uploadedPages.length > 0 && (
                      <button 
                        onClick={clearActiveUpload}
                        className="text-xs text-red-400 hover:underline font-bold"
                      >
                        إعادة تعيين وبدء جديد
                      </button>
                    )}
                  </div>

                  {/* Upload Form Tab Selectors */}
                  <div className="grid grid-cols-3 gap-2 bg-slate-950 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setActiveUploadTab("zip")}
                      className={`flex items-center justify-center gap-2 py-2.5 text-xs font-bold rounded-lg transition ${
                        activeUploadTab === "zip" ? "bg-slate-800 text-emerald-400" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <FolderArchive className="h-4 w-4" />
                      <span>ملف ZIP</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveUploadTab("pdf")}
                      className={`flex items-center justify-center gap-2 py-2.5 text-xs font-bold rounded-lg transition ${
                        activeUploadTab === "pdf" ? "bg-slate-800 text-emerald-400" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <FileText className="h-4 w-4" />
                      <span>ملف PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveUploadTab("images")}
                      className={`flex items-center justify-center gap-2 py-2.5 text-xs font-bold rounded-lg transition ${
                        activeUploadTab === "images" ? "bg-slate-800 text-emerald-400" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <ImageIcon className="h-4 w-4" />
                      <span>رفع صور يدوي</span>
                    </button>
                  </div>

                  {/* Extraction Logging Indicator */}
                  {isExtracting && (
                    <div className="flex flex-col items-center justify-center gap-3 p-8 border border-emerald-500/20 bg-emerald-500/5 rounded-2xl animate-pulse">
                      <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
                      <p className="text-xs font-mono text-slate-300">{extractionStatus}</p>
                    </div>
                  )}

                  {/* Dynamic Tab Panes */}
                  {!isExtracting && uploadedPages.length === 0 && (
                    <div className="relative">
                      
                      {activeUploadTab === "zip" && (
                        <label className="flex flex-col items-center justify-center h-52 border-2 border-dashed border-slate-800 hover:border-emerald-500/50 bg-slate-950/40 rounded-2xl cursor-pointer transition p-6 text-center">
                          <FolderArchive className="h-10 w-10 text-emerald-400 mb-3" />
                          <span className="text-sm font-bold text-white">اختر ملف ZIP للمانغا</span>
                          <span className="text-xs text-slate-500 mt-2 max-w-xs leading-relaxed">
                            تأكد أن الملف يحتوي على صور صفحات المانغا مرتبة، وسيقوم النظام بفكها وترتيبها تلقائياً.
                          </span>
                          <input 
                            type="file" 
                            accept=".zip" 
                            onChange={handleZipUpload}
                            className="hidden" 
                          />
                        </label>
                      )}

                      {activeUploadTab === "pdf" && (
                        <label className="flex flex-col items-center justify-center h-52 border-2 border-dashed border-slate-800 hover:border-emerald-500/50 bg-slate-950/40 rounded-2xl cursor-pointer transition p-6 text-center">
                          <FileText className="h-10 w-10 text-emerald-400 mb-3" />
                          <span className="text-sm font-bold text-white">اختر ملف PDF للمانغا</span>
                          <span className="text-xs text-slate-500 mt-2 max-w-xs leading-relaxed">
                            سيقوم محول الـ PDF المدمج بتحويل صفحات المستند إلى صور عالية الدقة داخل المتصفح مباشرة.
                          </span>
                          <input 
                            type="file" 
                            accept=".pdf" 
                            onChange={handlePdfUpload}
                            className="hidden" 
                          />
                        </label>
                      )}

                      {activeUploadTab === "images" && (
                        <label className="flex flex-col items-center justify-center h-52 border-2 border-dashed border-slate-800 hover:border-emerald-500/50 bg-slate-950/40 rounded-2xl cursor-pointer transition p-6 text-center">
                          <ImageIcon className="h-10 w-10 text-emerald-400 mb-3" />
                          <span className="text-sm font-bold text-white">اختر مجموعة صور المانغا</span>
                          <span className="text-xs text-slate-500 mt-2 max-w-xs leading-relaxed">
                            يمكنك تحديد صفحة واحدة أو صفحات متعددة دفعة واحدة (JPEG, PNG, WebP).
                          </span>
                          <input 
                            type="file" 
                            multiple 
                            accept="image/*" 
                            onChange={handleImagesUpload}
                            className="hidden" 
                          />
                        </label>
                      )}

                    </div>
                  )}

                  {/* Active Page Preview and Configuration Drawer */}
                  {uploadedPages.length > 0 && !isExtracting && (
                    <div className="flex flex-col gap-6">
                      
                      {/* Name input */}
                      <div className="flex flex-col gap-2">
                        <label className="text-xs font-bold text-slate-400">عنوان المانغا / الفصل المرفوع:</label>
                        <input
                          type="text"
                          value={customTitle}
                          onChange={(e) => setCustomTitle(e.target.value)}
                          placeholder="مثال: ون بيس الفصل 1110"
                          className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      {/* Summary statistics */}
                      <div className="flex items-center justify-between bg-slate-950 p-4 rounded-xl border border-slate-900 text-xs">
                        <div className="flex items-center gap-2">
                          <CheckCircle className="h-4.5 w-4.5 text-emerald-400" />
                          <span>تم معالجة وتجهيز: <strong className="text-emerald-400">{uploadedPages.length} صفحة مانغا</strong></span>
                        </div>
                        {activeUploadTab === "images" && (
                          <label className="text-emerald-400 hover:underline cursor-pointer font-bold">
                            + إضافة المزيد من الصفحات
                            <input 
                              type="file" 
                              multiple 
                              accept="image/*" 
                              onChange={handleImagesUpload}
                              className="hidden" 
                            />
                          </label>
                        )}
                      </div>

                      {/* Grid listing all pages */}
                      <div className="flex flex-col gap-2.5">
                        <span className="text-xs font-bold text-slate-400">تنظيم وترتيب صفحات المانغا (اسحب أو رتب يدوياً):</span>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 max-h-[340px] overflow-y-auto p-2 bg-slate-950 rounded-xl border border-slate-900">
                          {uploadedPages.map((page, index) => (
                            <div key={index} className="group relative aspect-[3/4] bg-slate-900 border border-slate-800 rounded-lg overflow-hidden flex flex-col justify-end">
                              <img src={page} alt={`Page ${index + 1}`} className="absolute inset-0 w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/45" />
                              
                              {/* Page number badge */}
                              <span className="absolute top-1 right-1 bg-slate-950/80 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border border-slate-800 text-slate-300">
                                {index + 1}
                              </span>

                              {/* Controls */}
                              <div className="relative z-10 flex items-center justify-between p-1.5 bg-slate-950/85 backdrop-blur-xs border-t border-slate-800 gap-1 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                                <div className="flex gap-1">
                                  <button
                                    onClick={() => movePage(index, "prev")}
                                    disabled={index === 0}
                                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-25"
                                    title="تحريك للخلف"
                                  >
                                    <ChevronRight className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    onClick={() => movePage(index, "next")}
                                    disabled={index === uploadedPages.length - 1}
                                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-25"
                                    title="تحريك للأمام"
                                  >
                                    <ChevronLeft className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <button
                                  onClick={() => deletePage(index)}
                                  className="p-1 rounded bg-red-950/70 hover:bg-red-500 hover:text-white text-red-400"
                                  title="حذف الصفحة"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                    </div>
                  )}

                </div>

                {/* Left: Quick Actions sidebar */}
                <div className="lg:col-span-4 flex flex-col gap-6">
                  
                  {/* Option config */}
                  <div className="bg-slate-900/40 border border-slate-900 p-6 rounded-2xl shadow-xl flex flex-col gap-5">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-widest font-mono">الإعدادات المسبقة للترجمة</span>
                    <div className="h-[1px] bg-slate-800" />
                    
                    <div className="flex flex-col gap-2">
                      <label className="text-xs font-bold text-slate-400">لغة الترجمة المطلوبة:</label>
                      <select
                        value={targetLang.code}
                        onChange={(e) => {
                          const lang = TARGET_LANGUAGES.find((l) => l.code === e.target.value);
                          if (lang) setTargetLang(lang);
                        }}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200 focus:border-emerald-500 focus:outline-none"
                      >
                        {TARGET_LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.flag} {lang.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Launch Core reader */}
                    <button
                      onClick={startReading}
                      disabled={uploadedPages.length === 0}
                      className="w-full py-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:opacity-95 text-white font-bold text-sm tracking-wide shadow-lg shadow-emerald-500/10 transition active:scale-95 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center gap-2"
                    >
                      <Sparkles className="h-4.5 w-4.5 animate-pulse" />
                      <span>بدء القراءة والترجمة الذكية</span>
                    </button>
                  </div>

                  {/* Manual Helper / Quick FAQ box */}
                  <div className="bg-slate-900/10 border border-slate-900/50 p-5 rounded-xl text-xs text-slate-500 leading-relaxed flex flex-col gap-2">
                    <span className="font-bold text-slate-400 flex items-center gap-1">
                      <HelpCircle className="h-4 w-4 text-emerald-400" />
                      كيف تبدأ القراءة والترجمة؟
                    </span>
                    <p>1. اختر تبويب رفع ملف الـ ZIP أو PDF أو صور يدوية.</p>
                    <p>2. اضبط الاسم وسلسلة الصفحات بما يناسبك.</p>
                    <p>3. اضغط "بدء القراءة" لفتح واجهة القراءة المتقدمة.</p>
                    <p>4. انقر فوق "ترجمة الصفحة (OCR)" لبث الترجمة عبر الذكاء الاصطناعي مباشرة!</p>
                  </div>

                </div>

              </div>

              {/* Shelf: Saved Mangas from database */}
              <div className="mt-16">
                
                <div className="flex items-center justify-between border-b border-slate-900 pb-4 mb-6">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                      <Bookmark className="h-4.5 w-4.5" />
                    </div>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-white">المانغا الخاصة بي (محفوظة محلياً)</h2>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">SAVED LOCAL SHELF</span>
                </div>

                {localMangas.length > 0 ? (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                    {localMangas.map((manga) => (
                      <div
                        key={manga.id}
                        onClick={() => readSavedManga(manga)}
                        className="group relative flex cursor-pointer flex-col overflow-hidden rounded-xl bg-slate-900/60 border border-slate-850 transition hover:-translate-y-1 hover:border-slate-700"
                      >
                        <div className="relative aspect-[3/4] w-full overflow-hidden bg-slate-950">
                          <img
                            src={manga.coverUrl}
                            alt={manga.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent opacity-80" />
                          
                          {/* Absolute delete button */}
                          <button
                            onClick={(e) => deleteSavedManga(manga.id, e)}
                            className="absolute top-2 left-2 flex h-7 w-7 items-center justify-center rounded-lg bg-red-950/80 border border-red-900/30 text-red-400 hover:bg-red-500 hover:text-white backdrop-blur-md opacity-0 group-hover:opacity-100 transition duration-200"
                            title="حذف من المكتبة"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="p-3 text-right">
                          <span className="font-mono text-[9px] text-emerald-400">أرشيف محلي</span>
                          <h3 className="line-clamp-2 font-display text-xs font-bold text-white group-hover:text-emerald-400 transition-colors">
                            {manga.title}
                          </h3>
                          <span className="text-[10px] text-slate-500 mt-1 block">
                            {manga.pages.length} صفحة
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-900 p-16 text-center text-slate-600">
                    <BookOpen className="mx-auto h-12 w-12 text-slate-700 mb-4" />
                    <h3 className="font-display text-base font-bold text-slate-500">مكتبة المانغا المرفوعة فارغة</h3>
                    <p className="mt-2 text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                      لم تقم برفع أي مانغا بعد. قم بسحب وإسقاط ملف مانغا ZIP أو PDF أو مجموعة صور لتخزينها والبدء في ترجمتها محلياً!
                    </p>
                  </div>
                )}

              </div>

            </div>

          </div>
        )}

        {/* Library dashboard */}
        {currentView === "library" && (
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8" dir="rtl">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-900 pb-6 mb-8">
              <div>
                <h1 className="font-display text-2xl font-extrabold text-white tracking-tight sm:text-3xl">
                  مكتبتك الشخصية
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  تتبع المانجا المرفوعة وسجل فصولك المقروءة ومتابعة التقدم.
                </p>
              </div>
            </div>

            {/* Direct display of local shelf */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {localMangas.map((manga) => (
                <div
                  key={manga.id}
                  onClick={() => readSavedManga(manga)}
                  className="group relative flex cursor-pointer flex-col overflow-hidden rounded-xl bg-slate-900/60 border border-slate-850 transition hover:-translate-y-1 hover:border-slate-700"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-slate-950">
                    <img
                      src={manga.coverUrl}
                      alt={manga.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent opacity-80" />
                    
                    {/* Absolute delete button */}
                    <button
                      onClick={(e) => deleteSavedManga(manga.id, e)}
                      className="absolute top-2 left-2 flex h-7 w-7 items-center justify-center rounded-lg bg-red-950/80 border border-red-900/30 text-red-400 hover:bg-red-500 hover:text-white backdrop-blur-md opacity-0 group-hover:opacity-100 transition duration-200"
                      title="حذف من المكتبة"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="p-3 text-right">
                    <span className="font-mono text-[9px] text-emerald-400">أرشيف محلي</span>
                    <h3 className="line-clamp-2 font-display text-xs font-bold text-white group-hover:text-emerald-400 transition-colors">
                      {manga.title}
                    </h3>
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      {manga.pages.length} صفحة
                    </span>
                  </div>
                </div>
              ))}
              
              {localMangas.length === 0 && (
                <div className="col-span-full rounded-2xl border border-dashed border-slate-900 p-16 text-center text-slate-600">
                  <Bookmark className="mx-auto h-12 w-12 text-slate-700 mb-4" />
                  <h3 className="font-display text-base font-bold text-slate-500">لا توجد مانغا مرفوعة حالياً</h3>
                  <p className="mt-2 text-xs text-slate-600 max-w-sm mx-auto">
                    ارفع المانغا الخاصة بك في الصفحة الرئيسية لتتمكن من تصفحها هنا.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Immersive Reader and OCR interface */}
        {currentView === "reader" && selectedChapter && selectedMangaId && (
          <ReaderPage
            chapter={selectedChapter}
            mangaId={selectedMangaId}
            onBack={() => {
              setCurrentView("explore");
              setSelectedChapter(null);
            }}
          />
        )}

      </main>

      {/* Footer copyright credit */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p dir="rtl">© {new Date().getFullYear()} AI Manga Reader. جميع الحقوق محفوظة لقراءة وترجمة المانجا بالذكاء الاصطناعي.</p>
        </div>
      </footer>

    </div>
  );
}
