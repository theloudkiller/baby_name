
import { AISuggestion, Gender } from "./types";

// Read either GEMINI_API_KEY or API_KEY to be compatible with env files
const API_KEY = process.env.GEMINI_API_KEY || process.env.API_KEY;
export const geminiEnabled = Boolean(API_KEY);

export const getAIBabyNames = async (style: string, gender: Gender): Promise<AISuggestion[]> => {
  if (!API_KEY) {
    console.warn('Gemini API key not set — returning empty suggestions.');
    return [];
  }

  // Dynamically import the SDK only when needed (avoids browser-time errors when key is missing)
  const { GoogleGenAI, Type } = await import('@google/genai');
  const ai = new GoogleGenAI({ apiKey: API_KEY });

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Suggest 5 unique and meaningful ${gender === 'unisex' ? 'unisex' : gender} baby names with a ${style} style. Include a brief meaning for each.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            meaning: { type: Type.STRING },
            gender: { type: Type.STRING }
          },
          required: ["name", "meaning", "gender"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text);
  } catch (e) {
    console.error("Failed to parse AI response", e);
    return [];
  }
};

export const getNameMeaning = async (name: string): Promise<string> => {
  if (!API_KEY) {
    console.warn('Gemini API key not set — returning empty meaning.');
    return '';
  }

  const { GoogleGenAI } = await import('@google/genai');
  const ai = new GoogleGenAI({ apiKey: API_KEY });

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `What is the origin and meaning of the baby name "${name}"? Keep it to one short sentence.`,
  });
  return response.text.trim();
};
