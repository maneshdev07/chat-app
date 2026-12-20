const { LANGUAGES } = require('./languages');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const GEMINI_TIMEOUT_MS = 20000;

// Translate text via the Gemini generateContent API.
// Throws an Error with `.status` set for HTTP-mappable failures.
async function translateWithGemini(text, targetLanguage, userPrompt) {
  if (!GEMINI_API_KEY) {
    const err = new Error('Translation is not configured. Add GEMINI_API_KEY to backend/.env');
    err.status = 503;
    throw err;
  }

  const targetLangName = LANGUAGES[targetLanguage] || 'English';
  const systemPrompt = userPrompt || 'You are Ayrene ✦, the calm multilingual studio guide. Keep replies concise, kind, and translate to the recipient\'s preferred language.';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(GEMINI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': GEMINI_API_KEY
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `${systemPrompt}\n\nTranslate the following text to ${targetLangName}:\n\n"${text}"\n\nRespond with ONLY the translated text. No explanations, no quotes, no alternatives, no transliteration notes.`
              }
            ]
          }
        ],
        generationConfig: { temperature: 0.1, maxOutputTokens: 1024 }
      }),
      signal: controller.signal
    });
  } catch (e) {
    clearTimeout(timer);
    const err = new Error(e.name === 'AbortError' ? 'Translation request timed out' : 'Could not reach the translation service');
    err.status = 502;
    throw err;
  }
  clearTimeout(timer);

  if (!response.ok) {
    let detail = '';
    try {
      const errBody = await response.json();
      detail = errBody?.error?.message || '';
    } catch (_) { /* ignore */ }
    const err = new Error(
      response.status === 400 || response.status === 403
        ? `Translation API rejected the request (${response.status})${detail ? ': ' + detail : ''}`
        : `Translation API error (${response.status})${detail ? ': ' + detail : ''}`
    );
    err.status = response.status === 429 ? 429 : response.status === 404 ? 503 : 502;
    throw err;
  }

  const data = await response.json();
  const translatedText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!translatedText || !translatedText.trim()) {
    const err = new Error('Translation service returned an empty result');
    err.status = 502;
    throw err;
  }
  return translatedText.trim();
}

module.exports = { translateWithGemini };
