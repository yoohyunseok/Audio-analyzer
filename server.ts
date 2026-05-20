import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini client on the server side
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey) {
  ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
}

// REST API endpoints
app.post("/api/gemini/analyze-track", async (req, res) => {
  const { trackName, key, bpm, timeSignature, chordProgression } = req.body;

  if (!ai) {
    return res.status(200).json({
      error: "Gemini API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
      suggestions: [
        "Create a tension-and-release pattern with secondary dominants.",
        "Add dynamic filter sweeps over the G7alt bar.",
        "Use spacey delays on the 2nd and 4th beats to reinforce the C Minor downbeats."
      ],
      aiAnalysis: "### API Key Configuration Needed\nNo Gemini API Key was found in the environment variables. To unlock state-of-the-art AI music analysis, improvisation advice, and mixing guidelines, please set the `GEMINI_API_KEY` under the secrets menu."
    });
  }

  try {
    const prompt = `You are a professional audio analysis AI and music theorist. Analyze the following track:
Track Name: "${trackName || 'Active Session'}"
Key: ${key || 'C Minor'}
BPM: ${bpm || 128}
Time Signature: ${timeSignature || '4/4'}
Chord Progression: ${JSON.stringify(chordProgression || [])}

Provide a well-structured JSON analysis response with these exact keys:
- "tonalFeel": A brief description of the mood/atmosphere of this key/scale.
- "improvisationScale": A recommended scale/mode to play solo or melody over this (e.g. C Dorian, C Natural Minor).
- "chordTips": A brief technical advice for playing each chord in the progression.
- "mixingAdvice": Detailed instructions for equalizing and mixing this content (e.g., frequencies to boost/cut at this BPM, compressor suggestions).
- "creativeIdeas": 3 bulleted unique creative ideas for arranging or sound-designing this track.

Return strictly JSON output adhering to the prompt request. No markdown wrap.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tonalFeel: { type: Type.STRING },
            improvisationScale: { type: Type.STRING },
            chordTips: { type: Type.STRING },
            mixingAdvice: { type: Type.STRING },
            creativeIdeas: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ["tonalFeel", "improvisationScale", "chordTips", "mixingAdvice", "creativeIdeas"]
        }
      }
    });

    const parsedData = JSON.parse(response.text || "{}");
    res.json(parsedData);
  } catch (error: any) {
    console.error("Gemini Error:", error);
    res.status(500).json({ error: error.message || "Failed to analyze track using Gemini" });
  }
});

// Prompt custom musical assistant Q&A
app.post("/api/gemini/ask", async (req, res) => {
  const { question, trackContext } = req.body;

  if (!ai) {
    return res.json({
      answer: "Gemini API key is not configured in Secrets. In offline demonstration mode, here is a general tip: Since the track is in C Minor, try incorporating the C Phrygian Dominant scale over the G7alt chord to add a mysterious, exotic tension before resolving back to Cm7."
    });
  }

  try {
    const prompt = `You are an expert modular synth designer, DAW expert, and mixing engineer.
The current track is:
- Key: ${trackContext.key}
- BPM: ${trackContext.bpm}
- Chord Progression: ${JSON.stringify(trackContext.chords)}

User asks: "${question}"

Please provide a helpful, concise, high-value professional answer (in Markdown syntax) guiding them.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    res.json({ answer: response.text });
  } catch (error: any) {
    console.error("Gemini Q&A Error:", error);
    res.status(500).json({ error: error.message || "Error communicating with Gemini" });
  }
});

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express server running on http://0.0.0.0:${PORT} in ${process.env.NODE_ENV || "development"} mode`);
  });
}

startServer();
