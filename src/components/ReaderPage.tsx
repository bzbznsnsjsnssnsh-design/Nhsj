import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
import { Chapter, OCRBlock, TARGET_LANGUAGES, Language } from "../types";
import { 
  ArrowLeft, ChevronLeft, ChevronRight, Sparkles, Volume2, 
  Settings, Eye, EyeOff, Type, Maximize2, Loader2, Info, Check, CornerDownLeft, VolumeX
} from "lucide-react";

export const PREMIUM_VOICES = [
  { id: "en-US-AvaMultilingualNeural", name: "إيفا (Ava) - صوت ناعم ♀" },
  { id: "en-US-AndrewMultilingualNeural", name: "أندرو (Andrew) - صوت هادئ ♂" },
  { id: "en-US-EmmaMultilingualNeural", name: "إيما (Emma) - صوت رنان ♀" },
  { id: "en-US-BrianMultilingualNeural", name: "برايان (Brian) - صوت سردي ♂" },
  { id: "en-US-JennyMultilingualNeural", name: "جيني (Jenny) - صوت مشرق ♀" },
  { id: "en-US-RyanMultilingualNeural", name: "رايان (Ryan) - صوت قوي ♂" },
  { id: "fr-FR-VivienneMultilingualNeural", name: "فيفيان (Vivienne) - صوت فرنسي ♀" },
  { id: "fr-FR-RemyMultilingualNeural", name: "ريمي (Remy) - صوت ذكي ♂" },
  { id: "de-DE-SeraphinaMultilingualNeural", name: "سيرافينا (Seraphina) - صوت دقيق ♀" },
  { id: "de-DE-FlorianMultilingualNeural", name: "فلوريان (Florian) - صوت فخم ♂" },
  { id: "zh-CN-XiaoxiaoMultilingualNeural", name: "شياوشياو (Xiaoxiao) - صوت صيني ♀" },
  { id: "pt-BR-ThalitaMultilingualNeural", name: "ثاليتا (Thalita) - صوت مريح ♀" },
  { id: "en-US-AdamMultilingualNeural", name: "آدم (Adam) - صوت دافئ ♂" },
  { id: "en-US-AmandaMultilingualNeural", name: "أماندا (Amanda) - صوت واضح ♀" },
  { id: "en-US-BrandonMultilingualNeural", name: "براندون (Brandon) - صوت رياضي ♂" },
  { id: "en-US-ChristopherMultilingualNeural", name: "كريستوفر (Christopher) - صوت فخم ♂" },
  { id: "en-US-CoraMultilingualNeural", name: "كورا (Cora) - صوت أنيق ♀" },
  { id: "en-US-DavisMultilingualNeural", name: "ديفيس (Davis) - صوت نقي ♂" },
  { id: "en-US-DerekMultilingualNeural", name: "ديريك (Derek) - صوت هادئ ♂" },
  { id: "en-US-DustinMultilingualNeural", name: "دوستين (Dustin) - صوت نشط ♂" },
  { id: "en-US-EvelynMultilingualNeural", name: "إيفلين (Evelyn) - صوت معبر ♀" },
  { id: "en-US-LewisMultilingualNeural", name: "لويس (Lewis) - صوت ممتاز ♂" },
  { id: "en-US-LolaMultilingualNeural", name: "لولا (Lola) - صوت ناعم ♀" },
  { id: "en-US-NancyMultilingualNeural", name: "نانسي (Nancy) - صوت مباشر ♀" },
  { id: "en-US-PhoebeMultilingualNeural", name: "فيبي (Phoebe) - صوت مشرق ♀" },
  { id: "en-US-SamuelMultilingualNeural", name: "صموئيل (Samuel) - صوت دافئ ♂" },
  { id: "en-US-SteffanMultilingualNeural", name: "ستيفان (Steffan) - صوت حماسي ♂" },
  { id: "en-US-StephenMultilingualNeural", name: "ستيفن (Stephen) - صوت وقور ♂" },
  { id: "en-US-EchoTurboMultilingualNeural", name: "إيكو (Echo - سريع) ♂" },
  { id: "en-US-FableTurboMultilingualNeural", name: "فيبل (Fable - درامي) ♂" },
  { id: "en-US-OnyxTurboMultilingualNeural", name: "أونيكس (Onyx - عميق) ♂" },
  { id: "en-US-NovaTurboMultilingualNeural", name: "نوفا (Nova - ذكي) ♀" }
];

interface MangaBubbleProps {
  key?: string;
  block: OCRBlock;
  index: number;
  bubbleStyle: "solid" | "glass" | "glowing";
  fontColor: string;
  hideBackground: boolean;
  speakingBlockIndex: number | null;
  isTtsLoading: boolean;
  speakText: (text: string, index: number) => void;
  currentPageIndex: number;
}

function MangaBubble({
  block,
  index,
  bubbleStyle,
  fontColor,
  hideBackground,
  speakingBlockIndex,
  isTtsLoading,
  speakText,
  currentPageIndex,
}: MangaBubbleProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const [fontSize, setFontSize] = useState<number>(14);

  const { yMin, xMin, yMax, xMax } = block.box;
  const baseWidth = xMax - xMin;
  const baseHeight = yMax - yMin;

  const centerX = (xMin + xMax) / 2;
  const centerY = (yMin + yMax) / 2;

  const text = block.translatedText || "";
  const charCount = text.length;

  // Let's compute dynamic width and height scale based on character count relative to base area
  const capacity = Math.max(15, baseWidth * baseHeight * 0.4);
  const sizeScale = Math.min(1.4, Math.max(1.0, Math.sqrt(charCount / capacity)));

  const finalWidth = baseWidth * sizeScale;
  const finalHeight = baseHeight * sizeScale;

  useLayoutEffect(() => {
    const container = containerRef.current;
    const textEl = textRef.current;
    if (!container || !textEl) return;

    // Fast Binary Search to find the largest fitting font size (7px to 48px)
    let minSize = 7;
    let maxSize = 48;
    let optimalSize = 13;

    for (let i = 0; i < 12; i++) {
      const mid = Math.floor((minSize + maxSize) / 2);
      textEl.style.fontSize = `${mid}px`;

      // Check overflow (accounting for internal padding of 10px on each side)
      const padding = hideBackground ? 4 : 20;
      const hasOverflow = 
        textEl.scrollHeight > (container.clientHeight - padding) ||
        textEl.scrollWidth > (container.clientWidth - padding);

      if (hasOverflow) {
        maxSize = mid - 1;
      } else {
        optimalSize = mid;
        minSize = mid + 1;
      }
    }

    setFontSize(Math.max(8, optimalSize));
  }, [text, finalWidth, finalHeight, hideBackground]);

  let bubbleClasses = "";
  if (hideBackground) {
    bubbleClasses = "bg-transparent border-0 shadow-none";
  } else if (bubbleStyle === "solid") {
    bubbleClasses = "bg-white rounded-[14px]"; // border-radius between 10 and 16px, no border, no shadow
  } else if (bubbleStyle === "glass") {
    bubbleClasses = "bg-slate-950/80 border border-slate-800/80 rounded-[14px] backdrop-blur-sm shadow-md";
  } else {
    bubbleClasses = "bg-emerald-950/45 border-2 border-emerald-500 rounded-[14px] shadow-[0_0_15px_rgba(16,185,129,0.3)] backdrop-blur-xs";
  }

  const bubbleStyleProps: React.CSSProperties = {
    position: "absolute",
    left: `${centerX}%`,
    top: `${centerY}%`,
    transform: "translate(-50%, -50%)",
    width: `${finalWidth}%`,
    height: `${finalHeight}%`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: hideBackground ? "2px" : "10px", // 8 to 12px padding
    boxSizing: "border-box",
    cursor: "pointer",
    zIndex: 10,
    transition: "all 0.15s ease-out",
  };

  const textStyleProps: React.CSSProperties = {
    fontSize: `${fontSize}px`,
    color: fontColor,
    margin: 0,
    padding: 0,
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    lineHeight: "1.25",
    wordBreak: "break-word",
    overflow: "hidden",
  };

  if (hideBackground) {
    textStyleProps.textShadow = fontColor.toLowerCase() === "#ffffff"
      ? "1px 1px 2px #000000, -1px -1px 2px #000000, 1px -1px 2px #000000, -1px 1px 2px #000000"
      : "1px 1px 2px #ffffff, -1px -1px 2px #ffffff, 1px -1px 2px #ffffff, -1px 1px 2px #ffffff";
  }

  const isSpeaking = speakingBlockIndex === index;

  return (
    <div
      ref={containerRef}
      style={bubbleStyleProps}
      onClick={() => speakText(block.translatedText, index)}
      className={`text-overlay-bubble group select-text font-display font-semibold text-center ${bubbleClasses}`}
      title="انقر لتشغيل النطق الصوتي (TTS)"
    >
      <p 
        ref={textRef}
        style={textStyleProps} 
        className="select-all font-sans tracking-wide"
      >
        {block.translatedText}
      </p>

      {/* Speak Mic Indicator */}
      <span className={`absolute bottom-0.5 left-0.5 p-0.5 rounded-full ${
        isSpeaking ? "bg-emerald-500 text-white animate-pulse" : "bg-slate-900/30 text-slate-400 group-hover:block hidden"
      }`}>
        {isSpeaking && isTtsLoading ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <Volume2 className="h-3 w-3" />
        )}
      </span>

      {/* Tooltip containing original text on hover */}
      <div className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:flex flex-col gap-1 w-48 p-2 rounded bg-slate-900 text-[10px] text-slate-300 border border-slate-800 shadow-xl pointer-events-none">
        <span className="font-bold text-emerald-400 text-[9px] uppercase tracking-wider font-mono">النص الأصلي (OCR):</span>
        <p className="line-clamp-4 leading-normal">{block.originalText}</p>
      </div>
    </div>
  );
}

interface ReaderPageProps {
  chapter: {
    id: string;
    title: string;
    chapter: string;
    pages?: string[];
    isLocal?: boolean;
  };
  mangaId: string;
  onBack: () => void;
}

export default function ReaderPage({ chapter, mangaId, onBack }: ReaderPageProps) {
  const [pages, setPages] = useState<string[]>([]);
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // OCR/Translation states
  const [targetLang, setTargetLang] = useState<Language>(TARGET_LANGUAGES[0]); // Default to Arabic
  const [ocrLoading, setOcrLoading] = useState<boolean>(false);
  const [pageOcrData, setPageOcrData] = useState<Record<number, OCRBlock[]>>({});
  const [showOverlays, setShowOverlays] = useState<boolean>(true);
  const [bubbleStyle, setBubbleStyle] = useState<"solid" | "glass" | "glowing">("solid");
  const [translatorEngine, setTranslatorEngine] = useState<"google" | "gemini">(() => {
    return (localStorage.getItem("reader_translator_engine") as "google" | "gemini") || "google";
  });
  
  // TTS State
  const [speakingBlockIndex, setSpeakingBlockIndex] = useState<number | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Premium Microsoft Edge TTS States
  const [activeAudio, setActiveAudio] = useState<HTMLAudioElement | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const [selectedEdgeVoice, setSelectedEdgeVoice] = useState<string>(() => {
    return localStorage.getItem("reader_edge_voice") || "en-US-EmmaMultilingualNeural";
  });
  const [isTtsLoading, setIsTtsLoading] = useState<boolean>(false);
  const [preloadedAudio, setPreloadedAudio] = useState<Record<string, string>>({});

  // Additional Bubble Styling Preferences
  const [fontColor, setFontColor] = useState<string>(() => {
    return localStorage.getItem("reader_font_color") || "#000000";
  });
  const [hideBackground, setHideBackground] = useState<boolean>(() => {
    return localStorage.getItem("reader_hide_background") === "true";
  });

  // Cleanup audio playbacks on unmount
  useEffect(() => {
    return () => {
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("reader_font_color", fontColor);
  }, [fontColor]);

  useEffect(() => {
    localStorage.setItem("reader_hide_background", String(hideBackground));
  }, [hideBackground]);

  // Background audio pre-loading worker
  useEffect(() => {
    const blocks = pageOcrData[currentPageIndex];
    if (!blocks || blocks.length === 0 || isMuted) return;

    let active = true;

    const preloadAll = async () => {
      for (let i = 0; i < blocks.length; i++) {
        if (!active) break;
        const cacheKey = `${currentPageIndex}_${i}`;
        
        // Skip if already preloaded
        if (preloadedAudio[cacheKey]) continue;

        try {
          const text = blocks[i].translatedText;
          if (!text || !text.trim()) continue;

          const res = await fetch("/api/manga/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text,
              voiceName: selectedEdgeVoice
            })
          });

          if (res.ok) {
            const data = await res.json();
            if (data.audio && active) {
              setPreloadedAudio(prev => ({
                ...prev,
                [cacheKey]: data.audio
              }));
            }
          }
        } catch (e) {
          console.error("Failed to preload block audio", i, e);
        }

        // Delay to prevent rate limits or server overload
        await new Promise(r => setTimeout(r, 700));
      }
    };

    preloadAll();

    return () => {
      active = false;
    };
  }, [pageOcrData, currentPageIndex, selectedEdgeVoice, isMuted]);

  // Reader View Mode (fit height vs fit width for tall manhwas)
  const [viewMode, setViewMode] = useState<"fit-height" | "fit-width">(() => {
    return (localStorage.getItem("reader_view_mode") as "fit-height" | "fit-width") || "fit-width";
  });

  // References
  const containerRef = useRef<HTMLDivElement>(null);
  const ttsUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Fetch chapter pages on mount
  useEffect(() => {
    let active = true;

    async function fetchPages() {
      try {
        setLoading(true);
        setError(null);
        
        if (chapter.isLocal && chapter.pages) {
          setPages(chapter.pages);
          
          // Save progress to localStorage
          const history = JSON.parse(localStorage.getItem("manga_history") || "{}");
          history[mangaId] = {
            chapterId: chapter.id,
            chapterNumber: chapter.chapter,
            pageIndex: 0,
            timestamp: Date.now(),
          };
          localStorage.setItem("manga_history", JSON.stringify(history));
          return;
        }
        
        const res = await fetch(`/api/manga/chapter-pages/${chapter.id}`);
        if (!res.ok) throw new Error("فشل في تحميل صفحات هذا الفصل");
        
        const data = await res.json();
        if (!active) return;

        if (data.pages && data.pages.length > 0) {
          setPages(data.pages);
        } else {
          throw new Error("الفصل لا يحتوي على أي صفحات");
        }

        // Save progress to localStorage
        const history = JSON.parse(localStorage.getItem("manga_history") || "{}");
        history[mangaId] = {
          chapterId: chapter.id,
          chapterNumber: chapter.chapter,
          pageIndex: 0,
          timestamp: Date.now(),
        };
        localStorage.setItem("manga_history", JSON.stringify(history));

      } catch (err: any) {
        if (active) setError(err.message || "حدث خطأ غير متوقع");
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchPages();

    return () => {
      active = false;
      window.speechSynthesis.cancel();
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
    };
  }, [chapter.id]);

  // Handle page index change
  const handlePageChange = (newIndex: number) => {
    if (newIndex >= 0 && newIndex < pages.length) {
      setCurrentPageIndex(newIndex);
      window.speechSynthesis.cancel();
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
      setSpeakingBlockIndex(null);

      // Save page progress to history
      const history = JSON.parse(localStorage.getItem("manga_history") || "{}");
      if (history[mangaId]) {
        history[mangaId].pageIndex = newIndex;
        history[mangaId].timestamp = Date.now();
        localStorage.setItem("manga_history", JSON.stringify(history));
      }
    }
  };

  // Run Gemini OCR on current page
  const runOcrAndTranslate = async () => {
    if (ocrLoading) return;
    const currentImgUrl = pages[currentPageIndex];
    if (!currentImgUrl) return;

    try {
      setOcrLoading(true);
      
      const body: any = {
        targetLanguage: targetLang.code,
        translatorEngine: translatorEngine,
      };

      if (chapter.isLocal) {
        body.imageBase64 = currentImgUrl;
      } else {
        body.imageUrl = currentImgUrl;
      }
      
      const response = await fetch("/api/manga/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        throw new Error("فشلت عملية التعرف على الحروف والترجمة عبر Gemini API");
      }

      const data = await response.json();
      
      // Save data for this specific page
      setPageOcrData((prev) => ({
        ...prev,
        [currentPageIndex]: data.blocks || [],
      }));

    } catch (err: any) {
      console.error("OCR API error:", err);
      alert(err.message || "فشلت الترجمة الذكية بالذكاء الاصطناعي");
    } finally {
      setOcrLoading(false);
    }
  };

  // Text to speech player
  const speakText = async (text: string, index: number) => {
    if (isMuted) return;

    // Stop current playbacks
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    setActiveAudio(null);

    if (speakingBlockIndex === index) {
      setSpeakingBlockIndex(null);
      return;
    }

    const cacheKey = `${currentPageIndex}_${index}`;
    const cachedAudioBase64 = preloadedAudio[cacheKey];

    if (cachedAudioBase64) {
      // Play immediately from preloaded cache!
      console.log(`[TTS Cache Hit] Playing block ${index} instantly!`);
      const audioUrl = `data:audio/mp3;base64,${cachedAudioBase64}`;
      const audio = new Audio(audioUrl);
      activeAudioRef.current = audio;
      setActiveAudio(audio);
      setSpeakingBlockIndex(index);

      audio.onended = () => {
        setSpeakingBlockIndex(null);
        setActiveAudio(null);
        activeAudioRef.current = null;
      };
      audio.onerror = () => {
        setSpeakingBlockIndex(null);
        setActiveAudio(null);
        activeAudioRef.current = null;
      };

      audio.play().catch((playError) => {
        console.error("Audio cached playback error:", playError);
        setSpeakingBlockIndex(null);
        setActiveAudio(null);
        activeAudioRef.current = null;
      });
      return;
    }

    // Cache miss - load normally with loading spinner
    setIsTtsLoading(true);
    setSpeakingBlockIndex(index);
    
    try {
      const response = await fetch("/api/manga/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          voiceName: selectedEdgeVoice
        })
      });

      if (!response.ok) {
        throw new Error("Failed to generate TTS audio");
      }

      const data = await response.json();
      if (data.audio) {
        // Cache it for future clicks
        setPreloadedAudio(prev => ({
          ...prev,
          [cacheKey]: data.audio
        }));

        const audioUrl = `data:audio/mp3;base64,${data.audio}`;
        const audio = new Audio(audioUrl);
        activeAudioRef.current = audio;
        setActiveAudio(audio);
        
        audio.onended = () => {
          setSpeakingBlockIndex(null);
          setActiveAudio(null);
          activeAudioRef.current = null;
        };
        audio.onerror = () => {
          setSpeakingBlockIndex(null);
          setActiveAudio(null);
          activeAudioRef.current = null;
        };

        audio.play().catch((playError) => {
          console.error("Audio playback error:", playError);
          setSpeakingBlockIndex(null);
          setActiveAudio(null);
          activeAudioRef.current = null;
        });
      } else {
        throw new Error("No audio payload returned from server");
      }
    } catch (err) {
      console.error("TTS generation error:", err);
      setSpeakingBlockIndex(null);
    } finally {
      setIsTtsLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 text-slate-400">
        <Loader2 className="h-10 w-10 animate-spin text-emerald-400" />
        <p className="font-mono text-sm">جاري تنزيل وتشفير صفحات الفصل...</p>
      </div>
    );
  }

  if (error || pages.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-red-900/30 bg-red-950/10 p-6 text-center text-slate-200" dir="rtl">
        <p className="text-sm text-slate-400">{error || "هذا الفصل فارغ حالياً."}</p>
        <button
          onClick={onBack}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium hover:bg-slate-800 transition"
        >
          <ArrowLeft className="h-4 w-4" />
          العودة للمانجا
        </button>
      </div>
    );
  }

  const currentPageUrl = pages[currentPageIndex];
  const proxiedPageUrl = chapter.isLocal
    ? currentPageUrl
    : `/api/proxy-image?url=${encodeURIComponent(currentPageUrl)}`;
  const currentOcrBlocks = pageOcrData[currentPageIndex] || [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col" dir="rtl">
      
      {/* Top Navigation Control Bar */}
      <div className="sticky top-0 z-30 w-full border-b border-slate-900 bg-slate-950/90 backdrop-blur-md px-4 py-3 flex items-center justify-between">
        
        {/* Back and Chapter Metadata */}
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 hover:bg-slate-800 transition active:scale-95"
          >
            <ArrowLeft className="h-5 w-5 rotate-180" />
          </button>
          <div className="flex flex-col">
            <h4 className="text-xs font-mono text-slate-500">الفصل {chapter.chapter}</h4>
            <span className="font-display text-sm font-bold text-white line-clamp-1 max-w-[180px] sm:max-w-xs">
              {chapter.title}
            </span>
          </div>
        </div>

        {/* Page Navigators */}
        <div className="flex items-center gap-1 bg-slate-900 rounded-lg p-1">
          <button
            disabled={currentPageIndex === pages.length - 1}
            onClick={() => handlePageChange(currentPageIndex + 1)}
            className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition"
            title="الصفحة السابقة"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          
          <span className="px-3 font-mono text-xs font-semibold text-slate-300">
            {currentPageIndex + 1} / {pages.length}
          </span>

          <button
            disabled={currentPageIndex === 0}
            onClick={() => handlePageChange(currentPageIndex - 1)}
            className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition"
            title="الصفحة التالية"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        </div>

        {/* AI Translation Selector & OCR launcher */}
        <div className="flex items-center gap-2">
          {/* Target Lang Selector */}
          <select
            value={targetLang.code}
            onChange={(e) => {
              const lang = TARGET_LANGUAGES.find((l) => l.code === e.target.value);
              if (lang) {
                setTargetLang(lang);
                // Clear OCR so they re-trigger with new language
                setPageOcrData((prev) => {
                  const copy = { ...prev };
                  delete copy[currentPageIndex];
                  return copy;
                });
              }
            }}
            className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-300 focus:border-emerald-500 focus:outline-none"
          >
            {TARGET_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.flag} {lang.name}
              </option>
            ))}
          </select>

          {/* Translator Engine Selection */}
          <select
            value={translatorEngine}
            onChange={(e) => {
              const engine = e.target.value as "google" | "gemini";
              setTranslatorEngine(engine);
              localStorage.setItem("reader_translator_engine", engine);
            }}
            className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-300 focus:border-emerald-500 focus:outline-none cursor-pointer"
            title="محرك الترجمة"
          >
            <option value="google">🌐 مترجم جوجل</option>
            <option value="gemini">✨ مترجم جمناي</option>
          </select>

          {/* Core OCR Action Button */}
          <button
            onClick={runOcrAndTranslate}
            disabled={ocrLoading}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition shadow-sm active:scale-95 ${
              currentOcrBlocks.length > 0
                ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                : "bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/10 hover:opacity-95"
            }`}
          >
            {ocrLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="hidden sm:inline">جاري الترجمة...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {currentOcrBlocks.length > 0 ? "إعادة الترجمة بالذكاء الاصطناعي" : "ترجمة الصفحة (OCR)"}
                </span>
              </>
            )}
          </button>
        </div>

      </div>

      {/* Main Manga Layout Area */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        
        {/* Floating Settings Tool Drawer */}
        <div className="bg-slate-900/50 md:bg-slate-900/30 border-b md:border-b-0 md:border-l border-slate-900 p-4 flex flex-wrap md:flex-col gap-4 items-center justify-center md:justify-start md:w-56 text-xs text-slate-300">
          
          <div className="flex flex-col gap-1 w-full hidden md:flex">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">الخيارات والتحكم</span>
            <div className="h-[1px] bg-slate-800 w-full my-1" />
          </div>

          {/* Visibility Toggle */}
          <div className="flex items-center justify-between gap-4 w-full">
            <span>عرض الترجمة:</span>
            <button
              onClick={() => setShowOverlays(!showOverlays)}
              className="flex h-7 w-12 items-center rounded-full bg-slate-800 p-1 transition duration-200 focus:outline-none"
            >
              <div
                className={`h-5 w-5 rounded-full shadow-md transform transition duration-200 ${
                  showOverlays ? "bg-emerald-400 translate-x-5" : "bg-slate-500 translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* View Mode Selector */}
          <div className="flex flex-col gap-1.5 w-full">
            <span>طريقة عرض الصفحة:</span>
            <div className="grid grid-cols-2 gap-1 bg-slate-950 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setViewMode("fit-width");
                  localStorage.setItem("reader_view_mode", "fit-width");
                }}
                className={`rounded py-1 text-[10px] font-bold transition ${
                  viewMode === "fit-width" ? "bg-slate-800 text-emerald-400 font-extrabold" : "text-slate-500 hover:text-slate-300"
                }`}
              >
                طولي (ملء العرض)
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode("fit-height");
                  localStorage.setItem("reader_view_mode", "fit-height");
                }}
                className={`rounded py-1 text-[10px] font-bold transition ${
                  viewMode === "fit-height" ? "bg-slate-800 text-emerald-400 font-extrabold" : "text-slate-500 hover:text-slate-300"
                }`}
              >
                كاملة (الارتفاع)
              </button>
            </div>
          </div>

          {/* Speech Synthesis Mute */}
          <div className="flex items-center justify-between gap-4 w-full">
            <span>قارئ ناطق (TTS):</span>
            <button
              onClick={() => {
                setIsMuted(!isMuted);
                if (activeAudioRef.current) {
                  activeAudioRef.current.pause();
                  activeAudioRef.current = null;
                }
                setSpeakingBlockIndex(null);
              }}
              className={`p-1.5 rounded-lg border transition ${
                isMuted 
                  ? "border-red-950 bg-red-500/10 text-red-400" 
                  : "border-emerald-950 bg-emerald-500/10 text-emerald-400"
              }`}
              title={isMuted ? "تم كتم الصوت" : "تشغيل الصوت التلقائي"}
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          {/* Premium Microsoft Edge Neural TTS Voice Selector */}
          {!isMuted && (
            <div className="flex flex-col gap-2 w-full text-right animate-fadeIn">
              <span className="flex items-center gap-1 text-[10px] text-slate-400 font-medium">
                <Sparkles className="h-3 w-3 text-emerald-400 animate-pulse" />
                الصوت المترجم الذكي:
              </span>
              <select
                value={selectedEdgeVoice}
                onChange={(e) => {
                  setSelectedEdgeVoice(e.target.value);
                  localStorage.setItem("reader_edge_voice", e.target.value);
                }}
                className="w-full mt-1 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[10px] text-slate-300 focus:border-emerald-500 focus:outline-none cursor-pointer hover:border-slate-700 transition"
              >
                {PREMIUM_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <div className="mt-1 text-[9px] text-slate-500 leading-normal bg-slate-950/40 p-1.5 rounded border border-slate-850">
                تقنية Edge TTS الذكية توفر صوتاً طبيعياً متعدد اللغات مع تحميل صوتي مسبق لتجنب الانتظار.
              </div>
            </div>
          )}

          {/* Hide Bubble Background Option */}
          <div className="flex items-center justify-between gap-4 w-full">
            <span>إخفاء خلفية الفقاعة:</span>
            <button
              onClick={() => setHideBackground(!hideBackground)}
              className="flex h-7 w-12 items-center rounded-full bg-slate-800 p-1 transition duration-200 focus:outline-none"
            >
              <div
                className={`h-5 w-5 rounded-full shadow-md transform transition duration-200 ${
                  hideBackground ? "bg-emerald-400 translate-x-5" : "bg-slate-500 translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Bubble Styling options */}
          {!hideBackground && (
            <div className="flex flex-col gap-1.5 w-full">
              <span>مظهر فقاعة الترجمة:</span>
              <div className="grid grid-cols-3 gap-1 bg-slate-950 p-0.5 rounded-lg">
                {(["solid", "glass", "glowing"] as const).map((style) => (
                  <button
                    key={style}
                    onClick={() => setBubbleStyle(style)}
                    className={`rounded py-1 text-[10px] font-bold uppercase transition ${
                      bubbleStyle === style ? "bg-slate-800 text-emerald-400 font-extrabold" : "text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    {style === "solid" ? "معتم" : style === "glass" ? "زجاجي" : "مضيء"}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Font Color Selector */}
          <div className="flex flex-col gap-1.5 w-full">
            <span>لون خط الترجمة:</span>
            <div className="flex items-center gap-1 bg-slate-950 p-1.5 rounded-lg justify-between border border-slate-900">
              {[
                { hex: "#000000", label: "أسود", text: "bg-black border-white" },
                { hex: "#ffffff", label: "أبيض", text: "bg-white border-slate-800" },
                { hex: "#ef4444", label: "أحمر", text: "bg-red-500 border-red-350" },
                { hex: "#10b981", label: "أخضر", text: "bg-emerald-500 border-emerald-350" },
                { hex: "#3b82f6", label: "أزرق", text: "bg-blue-500 border-blue-350" },
                { hex: "#f59e0b", label: "ذهبي", text: "bg-amber-500 border-amber-350" },
              ].map((color) => (
                <button
                  key={color.hex}
                  onClick={() => setFontColor(color.hex)}
                  title={color.label}
                  className={`h-5 w-5 rounded-full border transition-transform duration-200 ${color.text} ${
                    fontColor === color.hex ? "scale-125 ring-2 ring-emerald-500" : "opacity-75 hover:opacity-100 hover:scale-110"
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="mt-auto hidden md:flex flex-col gap-2 rounded-lg bg-slate-950 p-3 border border-slate-900 text-[10px] leading-relaxed text-slate-500">
            <div className="flex items-center gap-1.5 text-slate-400 font-bold">
              <Info className="h-3.5 w-3.5 text-emerald-400" />
              <span>تعليمات الترجمة:</span>
            </div>
            <p>1. انقر على "ترجمة الصفحة" للتعرف على النصوص عبر Gemini وترجمتها فوراً.</p>
            <p>2. ضع مؤشر الماوس فوق الفقاعات لرؤية النص الأصلي.</p>
            <p>3. انقر على أي فقاعة للاستماع للنطق الصوتي بشكل فوري وبدون أي انتظار.</p>
          </div>

        </div>

        {/* Dynamic Interactive Stage */}
        <div className="flex-1 overflow-auto p-4 flex justify-center bg-slate-950 select-none">
          
          <div className="relative inline-block max-w-full">
            
            {/* The main manga image */}
            <img
              src={proxiedPageUrl}
              alt={`Manga page ${currentPageIndex + 1}`}
              referrerPolicy="no-referrer"
              className={`rounded-lg shadow-2xl transition-all duration-350 ${
                viewMode === "fit-height"
                  ? "max-h-[82vh] md:max-h-[85vh] w-auto h-auto object-contain"
                  : "w-full max-w-xl sm:max-w-2xl md:max-w-3xl h-auto object-contain"
              }`}
            />

            {/* OCR Overlays layers */}
            {showOverlays && currentOcrBlocks.map((block, index) => (
              <MangaBubble
                key={`${currentPageIndex}_${index}`}
                block={block}
                index={index}
                bubbleStyle={bubbleStyle}
                fontColor={fontColor}
                hideBackground={hideBackground}
                speakingBlockIndex={speakingBlockIndex}
                isTtsLoading={isTtsLoading}
                speakText={speakText}
                currentPageIndex={currentPageIndex}
              />
            ))}

            {/* If no OCR blocks loaded yet, and page has never been requested, show visual helper indicator */}
            {currentOcrBlocks.length === 0 && !ocrLoading && (
              <div className="absolute top-4 left-4 z-20">
                <button
                  onClick={runOcrAndTranslate}
                  className="flex items-center gap-1 bg-slate-900/80 hover:bg-emerald-500 hover:text-white backdrop-blur-md border border-slate-800/80 text-emerald-400 text-xs font-bold px-3 py-1.5 rounded-full shadow-lg transition active:scale-95"
                >
                  <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                  <span>اضغط هنا لترجمة الصفحة</span>
                </button>
              </div>
            )}

            {/* OCR Progress Loading bar Overlay */}
            {ocrLoading && (
              <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center gap-4 rounded-lg z-20">
                <div className="relative">
                  <div className="h-12 w-12 rounded-full border-4 border-slate-800 border-t-emerald-500 animate-spin" />
                  <Sparkles className="h-5 w-5 text-emerald-400 absolute inset-0 m-auto animate-pulse" />
                </div>
                <div className="flex flex-col items-center text-center max-w-xs px-4">
                  <h5 className="font-display text-sm font-bold text-white">الذكاء الاصطناعي يحلل الصفحة...</h5>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    يتعرف Gemini AI على النصوص، الفقاعات، والمشاهد ثم يترجمها بدقة مع الحفاظ على مواقعها الأصلية.
                  </p>
                </div>
              </div>
            )}

          </div>

        </div>

      </div>

    </div>
  );
}
