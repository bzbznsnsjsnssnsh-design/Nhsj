import express from "express";
import path from "path";
import cors from "cors";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { Communicate } from "edge-tts-ts";

dotenv.config();

const app = express();
const PORT = 3000;

// Enable JSON body parser with increased limit for base64 images
app.use(express.json({ limit: "20mb" }));
app.use(cors());

// Initialize Gemini Client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Helper: Normalize MangaDex manga structure
function normalizeManga(item: any) {
  const attributes = item.attributes || {};
  const id = item.id;
  const title = attributes.title?.en || attributes.title?.ja || attributes.title?.["ja-ro"] || Object.values(attributes.title || {})[0] || "Unknown Title";
  const altTitles = attributes.altTitles || [];
  const description = attributes.description?.en || attributes.description?.ar || Object.values(attributes.description || {})[0] || "No description available.";
  
  // Find cover art filename
  const coverRelationship = item.relationships?.find((r: any) => r.type === "cover_art");
  const coverFileName = coverRelationship?.attributes?.fileName;
  const coverUrl = coverFileName 
    ? `https://uploads.mangadex.org/covers/${id}/${coverFileName}`
    : null;

  // Find author
  const authorRelationship = item.relationships?.find((r: any) => r.type === "author");
  const authorName = authorRelationship?.attributes?.name || "Unknown Author";

  return {
    id,
    title,
    description,
    status: attributes.status,
    year: attributes.year,
    contentRating: attributes.contentRating,
    tags: attributes.tags?.map((t: any) => t.attributes?.name?.en).filter(Boolean) || [],
    coverUrl,
    author: authorName,
    originalLanguage: attributes.originalLanguage,
  };
}

// API Routes

// 1. Proxy Search Manga
app.get("/api/manga/search", async (req, res) => {
  try {
    const { q, limit = "24", offset = "0" } = req.query;
    if (!q) {
      return res.json({ results: [] });
    }

    const url = `https://api.mangadex.org/manga?title=${encodeURIComponent(q as string)}&limit=${limit}&offset=${offset}&includes[]=cover_art&includes[]=author`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`MangaDex returned code ${response.status}`);
    }
    const data = await response.json();
    const results = (data.data || []).map(normalizeManga);

    res.json({ results, total: data.total || results.length });
  } catch (error: any) {
    console.error("Search error:", error);
    res.status(500).json({ error: error.message || "Failed to search manga" });
  }
});

// 2. Proxy Popular Manga
app.get("/api/manga/popular", async (req, res) => {
  try {
    const { limit = "12" } = req.query;
    // Query MangaDex ordered by followedCount desc
    const url = `https://api.mangadex.org/manga?limit=${limit}&order[followedCount]=desc&includes[]=cover_art&includes[]=author`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`MangaDex returned code ${response.status}`);
    }
    const data = await response.json();
    const results = (data.data || []).map(normalizeManga);

    res.json({ results });
  } catch (error: any) {
    console.error("Popular manga error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch popular manga" });
  }
});

// 3. Proxy Latest Updates
app.get("/api/manga/latest", async (req, res) => {
  try {
    const { limit = "12" } = req.query;
    // Query latest created manga
    const url = `https://api.mangadex.org/manga?limit=${limit}&order[createdAt]=desc&includes[]=cover_art&includes[]=author`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`MangaDex returned code ${response.status}`);
    }
    const data = await response.json();
    const results = (data.data || []).map(normalizeManga);

    res.json({ results });
  } catch (error: any) {
    console.error("Latest manga error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch latest manga" });
  }
});

// 4. Proxy Manga Details
app.get("/api/manga/details/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const url = `https://api.mangadex.org/manga/${id}?includes[]=cover_art&includes[]=author&includes[]=artist`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`MangaDex returned code ${response.status}`);
    }
    const data = await response.json();
    if (!data.data) {
      return res.status(404).json({ error: "Manga not found" });
    }
    const result = normalizeManga(data.data);
    res.json({ manga: result });
  } catch (error: any) {
    console.error("Manga details error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch manga details" });
  }
});

// 5. Proxy Chapters Feed
app.get("/api/manga/chapters/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { offset = "0", limit = "100" } = req.query;
    
    // We fetch chapters sorted by chapter number (ascending or descending)
    // To serve better we can support multiple languages, but default to English and Arabic
    const url = `https://api.mangadex.org/manga/${id}/feed?limit=${limit}&offset=${offset}&order[chapter]=asc&translatedLanguage[]=en&translatedLanguage[]=ar&includes[]=scanlation_group`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`MangaDex returned code ${response.status}`);
    }
    const data = await response.json();

    const chapters = (data.data || []).map((ch: any) => {
      const attributes = ch.attributes || {};
      const groupRelationship = ch.relationships?.find((r: any) => r.type === "scanlation_group");
      const groupName = groupRelationship?.attributes?.name || "Independent";

      return {
        id: ch.id,
        title: attributes.title || `Chapter ${attributes.chapter || "One Shot"}`,
        chapter: attributes.chapter || "0",
        volume: attributes.volume || null,
        language: attributes.translatedLanguage,
        pages: attributes.pages,
        publishAt: attributes.publishAt,
        groupName,
      };
    }).filter((ch: any) => ch.pages > 0); // Filter out empty chapters

    res.json({ chapters, total: data.total || chapters.length });
  } catch (error: any) {
    console.error("Chapters error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch chapters" });
  }
});

// 6. Proxy Chapter Pages
app.get("/api/manga/chapter-pages/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const url = `https://api.mangadex.org/at-home/server/${id}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`MangaDex returned code ${response.status}`);
    }
    const data = await response.json();
    if (!data.chapter) {
      return res.status(404).json({ error: "Chapter pages not found" });
    }

    const { baseUrl, hash, data: highResFiles, dataSaver: lowResFiles } = data.chapter;

    // Standard high-res page URLs
    const pages = highResFiles.map((filename: string) => `${baseUrl}/data/${hash}/${filename}`);
    const pagesLowRes = lowResFiles.map((filename: string) => `${baseUrl}/data-saver/${hash}/${filename}`);

    res.json({
      hash,
      pages,
      pagesLowRes,
    });
  } catch (error: any) {
    console.error("Chapter pages error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch chapter pages" });
  }
});

// 7. Proxy Image (Bypass CORS and referer constraints)
app.get("/api/proxy-image", async (req, res) => {
  try {
    const { url } = req.query;
    if (!url || typeof url !== "string") {
      return res.status(400).json({ error: "Missing image URL" });
    }

    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0",
        "Referer": "https://mangadex.org",
      }
    });

    if (!response.ok) {
      return res.status(response.status).json({ error: "Failed to fetch image" });
    }

    const contentType = response.headers.get("content-type") || "image/jpeg";
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=86400"); // Cache for 1 day

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    res.send(buffer);
  } catch (error: any) {
    console.error("Image proxy error:", error);
    res.status(500).json({ error: "Failed to proxy image" });
  }
});

// Helper: Gemini Call with retries and fallback models
async function generateContentWithFallback(
  ai: any,
  params: { contents: any; config?: any },
  models: string[] = ["gemini-3.5-flash", "gemini-2.5-flash"]
) {
  let lastError: any = null;
  for (const model of models) {
    let retries = 2; // Try 3 times total (initial + 2 retries) for each model
    while (retries >= 0) {
      try {
        console.log(`[Gemini Fallback] Attempting with model: ${model} (${retries} retries remaining)`);
        const response = await ai.models.generateContent({
          model,
          contents: params.contents,
          config: params.config,
        });
        return response;
      } catch (err: any) {
        lastError = err;
        console.warn(`[Gemini Fallback] Failed with model ${model}:`, err.message || err);
        
        // Wait and retry if it's a transient rate limit / 503 / UNAVAILABLE / high demand error
        const errStr = String(err.message || "").toLowerCase();
        const isRetryable =
          err.status === 503 ||
          err.status === 429 ||
          errStr.includes("503") ||
          errStr.includes("429") ||
          errStr.includes("high demand") ||
          errStr.includes("temporary") ||
          errStr.includes("unavailable");

        if (isRetryable && retries > 0) {
          const delay = (3 - retries) * 1500;
          console.log(`[Gemini Fallback] Retryable error encountered. Waiting ${delay}ms before retry...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
          retries--;
        } else {
          break; // Break loop to proceed to next fallback model
        }
      }
    }
  }
  throw lastError || new Error("All attempts to call Gemini models failed.");
}

// Helper: Google Translate free API
async function translateWithGoogleFree(text: string, targetLanguage: string): Promise<string> {
  try {
    if (!text || !text.trim()) return "";
    
    // Map target language name to standard ISO-639-1 code
    let tl = "ar"; // default to Arabic
    const langLower = targetLanguage.toLowerCase();
    if (langLower.includes("ar") || langLower.includes("عرب")) tl = "ar";
    else if (langLower.includes("en") || langLower.includes("انجليز")) tl = "en";
    else if (langLower.includes("fr") || langLower.includes("فرنس")) tl = "fr";
    else if (langLower.includes("de") || langLower.includes("ألمان")) tl = "de";
    else if (langLower.includes("es") || langLower.includes("أسبان") || langLower.includes("إسبان")) tl = "es";
    else if (langLower.includes("tr") || langLower.includes("ترك")) tl = "tr";
    else if (langLower.includes("ru") || langLower.includes("روس")) tl = "ru";
    else if (langLower.includes("pt") || langLower.includes("برتغ")) tl = "pt";

    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${tl}&dt=t&q=${encodeURIComponent(text.trim())}`;
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      }
    });

    if (!response.ok) {
      throw new Error(`Google Translate responded with status ${response.status}`);
    }

    const data = await response.json();
    if (data && data[0]) {
      const translated = data[0].map((part: any) => part[0] || "").join("");
      return translated || text;
    }
    return text;
  } catch (err) {
    console.error("[Google Translate Free Error]:", err);
    return text; // fallback to original
  }
}

// 8. Gemini OCR & Google Translation Endpoint
app.post("/api/manga/ocr", async (req, res) => {
  try {
    const { imageUrl, imageBase64, targetLanguage = "Arabic", translatorEngine = "google" } = req.body;
    if (!imageUrl && !imageBase64) {
      return res.status(400).json({ error: "Missing imageUrl or imageBase64" });
    }

    let finalBase64 = "";
    let finalMimeType = "image/jpeg";

    if (imageBase64) {
      // Direct base64 input from uploaded page
      finalBase64 = imageBase64.replace(/^data:image\/[a-z]+;base64,/, "");
      const match = imageBase64.match(/^data:(image\/[a-z]+);base64,/);
      if (match) {
        finalMimeType = match[1];
      }
    } else {
      // Fetch the image to send to Gemini
      const imageResponse = await fetch(imageUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0",
          "Referer": "https://mangadex.org",
        }
      });

      if (!imageResponse.ok) {
        throw new Error(`Failed to fetch image for OCR: ${imageResponse.status}`);
      }

      finalMimeType = imageResponse.headers.get("content-type") || "image/jpeg";
      const arrayBuffer = await imageResponse.arrayBuffer();
      finalBase64 = Buffer.from(arrayBuffer).toString("base64");
    }

    const imagePart = {
      inlineData: {
        mimeType: finalMimeType,
        data: finalBase64,
      },
    };

    const textPart = {
      text: `Identify all text/speech bubbles and narration segments in this manga/manhua page.
Extract the original text from each bubble.
Provide extremely precise and tight coordinate boxes for each text bubble, specified as percentages of the image (0 to 100) where yMin is top, xMin is left, yMax is bottom, and xMax is right.
Ensure that the yMin, xMin, yMax, and xMax fit EXACTLY tight over the original text bubble on the image to avoid any misalignment, displacement, or offset. Do not leave empty margins.
Combine multi-line text boxes from the same speech bubble into one result object.
Return the exact JSON structure specified in the schema. Do not output anything other than JSON.`,
    };

    console.log(`Starting Gemini OCR layout extraction for translation to: ${targetLanguage}...`);

    const response = await generateContentWithFallback(ai, {
      contents: [imagePart, textPart],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              originalText: { 
                type: Type.STRING, 
                description: "The raw text detected in the speech bubble in its original language." 
              },
              translatedText: { 
                type: Type.STRING, 
                description: `Initial translated text.` 
              },
              box: {
                type: Type.OBJECT,
                description: "Normalized bounding box of the speech bubble in percent coordinates (0-100).",
                properties: {
                  yMin: { type: Type.NUMBER, description: "Top offset percentage (0 to 100)" },
                  xMin: { type: Type.NUMBER, description: "Left offset percentage (0 to 100)" },
                  yMax: { type: Type.NUMBER, description: "Bottom offset percentage (0 to 100)" },
                  xMax: { type: Type.NUMBER, description: "Right offset percentage (0 to 100)" },
                },
                required: ["yMin", "xMin", "yMax", "xMax"],
              },
            },
            required: ["originalText", "translatedText", "box"],
          },
        },
      },
    }, ["gemini-3.5-flash", "gemini-2.5-flash"]);

    const resultText = response.text;
    if (!resultText) {
      throw new Error("Gemini returned empty OCR text");
    }

    let blocks = JSON.parse(resultText.trim());

    // Perform free Google Translate API translation for each block if google is chosen
    if (Array.isArray(blocks) && translatorEngine === "google") {
      console.log(`Translating ${blocks.length} blocks via free Google Translate API...`);
      blocks = await Promise.all(
        blocks.map(async (block: any) => {
          if (block.originalText && block.originalText.trim()) {
            const googleTranslation = await translateWithGoogleFree(block.originalText, targetLanguage);
            return {
              ...block,
              translatedText: googleTranslation
            };
          }
          return block;
        })
      );
    } else {
      console.log(`Keeping Gemini's original translation for ${blocks?.length} blocks.`);
    }

    res.json({ blocks });
  } catch (error: any) {
    console.error("OCR Translation Error:", error);
    res.status(500).json({ error: error.message || "OCR Translation failed" });
  }
});

// 9. Premium Microsoft Edge TTS Endpoint (Using high-quality Multilingual Neural voices)
app.post("/api/manga/tts", async (req, res) => {
  try {
    const { text, voiceName = "en-US-EmmaMultilingualNeural" } = req.body;
    if (!text) {
      return res.status(400).json({ error: "Missing text to read" });
    }

    console.log(`Generating Microsoft Edge Neural TTS (${voiceName}) for text: "${text.substring(0, 30)}..."`);

    // Stream the audio using edge-tts-ts
    const comm = new Communicate(text, { voice: voiceName });
    const chunks: Buffer[] = [];
    
    for await (const chunk of comm.stream()) {
      if (chunk.type === "audio") {
        chunks.push(Buffer.from(chunk.data));
      }
    }

    if (chunks.length === 0) {
      throw new Error("Edge TTS returned empty audio stream");
    }

    const audioBuffer = Buffer.concat(chunks);
    const base64Audio = audioBuffer.toString("base64");

    return res.json({
      audio: base64Audio,
      mimeType: "audio/mp3"
    });
  } catch (error: any) {
    console.error("Edge TTS API Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate Edge TTS voice" });
  }
});


// Integrate Vite Middleware or serve static assets
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // Development Mode
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development server loaded in Express middleware.");
  } else {
    // Production Mode
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving static production files from /dist.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Manga Reader is running on http://localhost:${PORT}`);
  });
}

startServer();
