const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const API_KEY = process.env.GEMINI_API_KEY;
const translationCache = {};

app.post('/api/explain', async (req, res) => {
  const { word, sentence } = req.body;
  const cleanWord = word.trim().toLowerCase();

  if (translationCache[cleanWord]) {
    console.log(`🚀 Cache Hit: ${cleanWord}`);
    return res.json(translationCache[cleanWord]);
  }

  console.log(`📡 Calling Gemini for: ${cleanWord}`);

  // We are using the 2025 stable Lite model
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${API_KEY}`;

  try {
    // We name the constant 'fetchResponse' to avoid confusion with 'res'
    const fetchResponse = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `Explain "${cleanWord}" in the context of "${sentence}". Return ONLY JSON: {"translation": "...", "grammar": "...", "examples": ["...", "..."]}`
          }]
        }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });

    const data = await fetchResponse.json();

    if (data.error) {
      console.error("⚠️ Gemini Error:", data.error.message);
      // Fallback if rate limited (429)
      if (data.error.code === 429) {
        return res.status(429).json({ error: "Rate limit reached. Try again in 60s." });
      }
      return res.status(500).json({ error: data.error.message });
    }

    const aiText = data.candidates[0].content.parts[0].text;
    const parsedData = JSON.parse(aiText);

    // Save to cache
    translationCache[cleanWord] = parsedData;
    
    console.log(`✅ Success: ${cleanWord}`);
    res.json(parsedData);

  } catch (error) {
    console.error("❌ Server Crash avoided:", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

app.listen(5000, () => console.log("🚀 Server running on port 5000"));