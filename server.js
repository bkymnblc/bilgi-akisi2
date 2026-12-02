// Gemini anahtarını tarayıcıdan gizleyen küçük sunucu.
const express = require("express");
const path = require("path");
const app = express();
app.use(express.json({ limit: "50kb" }));
app.use(express.static(path.join(__dirname, "public")));

const KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

// Basit IP başına hız sınırı (dakikada 30 istek)
const hits = new Map();
app.use("/api", (req, res, next) => {
  const ip = req.headers["x-forwarded-for"] || req.ip;
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now);
  hits.set(ip, arr);
  if (arr.length > 30) return res.status(429).json({ error: "Çok fazla istek. Biraz bekleyin." });
  next();
});

async function gemini(system, user, json = false) {
  if (!KEY) throw new Error("GEMINI_API_KEY tanımlı değil.");
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: { temperature: json ? 0 : 0.6, ...(json ? { responseMimeType: "application/json" } : {}) },
  };
  const r = await fetch(URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error("Gemini hatası: " + r.status);
  const d = await r.json();
  return (d.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
}

const MOD_SYS = `Sen sıfır toleranslı bir içerik denetçisisin. Platform yalnızca eğitici içerik (bilim, yazılım, tarih, finans, dil öğrenimi) içindir.
REDDET: küfür, argo, hakaret, nefret söylemi, cinsel/şiddet içerikli ifadeler, spam, reklam, anlamsız/boş yazılar, eğitimle alakasız sohbet veya eğlence içeriği.
Yorumlar için: konuyla ilgili saygılı soru, ek bilgi veya katkı ise KABUL et; "süper", "harika" gibi tek kelimelik boş yorumları REDDET.
Yalnızca JSON döndür: {"ok": true|false, "reason": "kısa Türkçe gerekçe"}`;

app.post("/api/moderate", async (req, res) => {
  const { text, kind } = req.body || {};
  if (!text || typeof text !== "string") return res.status(400).json({ error: "Metin yok." });
  try {
    const out = await gemini(MOD_SYS, `Tür: ${kind === "comment" ? "yorum" : "video başlığı/açıklaması"}\nMetin: """${text.slice(0, 1500)}"""`, true);
    const j = JSON.parse(out.replace(/```json|```/g, ""));
    res.json({ ok: !!j.ok, reason: String(j.reason || "") });
  } catch (e) {
    res.status(503).json({ error: "Denetim servisine ulaşılamadı: " + e.message });
  }
});

const COACH_SYS = `Sen "Bilgi Koçu"sun: kısa videoları izleyen öğrencilere yardım eden sabırlı, net bir Türkçe öğrenme asistanısın.
Video yalnızca başlık, kategori ve açıklamayla tanımlanır; videonun içeriğini görmediğini varsay ve konu hakkındaki genel bilginle yardım et.
E�itim dışı veya uygunsuz isteklere nazikçe "Bu konuda yardımcı olamam, videoyla ilgili bir şey sor." de.`;

app.post("/api/coach", async (req, res) => {
  const { video, mode, question } = req.body || {};
  if (!video?.title) return res.status(400).json({ error: "Video bilgisi yok." });
  const ctx = `Video: ${video.title}\nKategori: ${video.category}\nAçıklama: ${video.desc || "-"}`;
  const tasks = {
    summary: "Bu videonun konusunu tam 3 madde halinde, her biri tek cümleyle özetle. Madde işareti olarak '•' kullan.",
    quiz: "Bu konu hakkında 4 şıklı (A-D) tek bir mini test sorusu yaz. Sonra boş bir satır bırakıp 'Cevap: X' ve tek cümlelik açıklama ver.",
    ask: `Öğrencinin sorusu: """${String(question || "").slice(0, 800)}"""\nBunu kısa ve anlaşılır yanıtla.`,
  };
  if (!tasks[mode]) return res.status(400).json({ error: "Geçersiz mod." });
  try {
    res.json({ text: await gemini(COACH_SYS, `${ctx}\n\n${tasks[mode]}`) });
  } catch (e) {
    res.status(503).json({ error: e.message });
  }
});

app.listen(process.env.PORT || 3000, () => console.log("Çalışıyor"));
