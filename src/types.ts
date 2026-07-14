export interface Manga {
  id: string;
  title: string;
  description: string;
  status: string;
  year?: number;
  contentRating: string;
  tags: string[];
  coverUrl: string | null;
  author: string;
  originalLanguage: string;
}

export interface Chapter {
  id: string;
  title: string;
  chapter: string;
  volume: string | null;
  language: string;
  pages: number;
  publishAt: string;
  groupName: string;
}

export interface OCRBlock {
  originalText: string;
  translatedText: string;
  box: {
    yMin: number;
    xMin: number;
    yMax: number;
    xMax: number;
  };
}

export interface Language {
  code: string;
  name: string;
  flag: string;
  voiceLang: string;
}

export const TARGET_LANGUAGES: Language[] = [
  { code: "Arabic", name: "العربية", flag: "🇸🇦", voiceLang: "ar" },
  { code: "English", name: "English", flag: "🇺🇸", voiceLang: "en" },
  { code: "Spanish", name: "Español", flag: "🇪🇸", voiceLang: "es" },
  { code: "French", name: "Français", flag: "🇫🇷", voiceLang: "fr" },
  { code: "Japanese", name: "日本語", flag: "🇯🇵", voiceLang: "ja" },
  { code: "Korean", name: "한국어", flag: "🇰🇷", voiceLang: "ko" },
  { code: "Chinese", name: "中文", flag: "🇨🇳", voiceLang: "zh" },
  { code: "German", name: "Deutsch", flag: "🇩🇪", voiceLang: "de" },
  { code: "Italian", name: "Italiano", flag: "🇮🇹", voiceLang: "it" },
  { code: "Russian", name: "Русский", flag: "🇷🇺", voiceLang: "ru" },
  { code: "Turkish", name: "Türkçe", flag: "🇹🇷", voiceLang: "tr" },
];
