import { manejarPeticionGeminiHttp } from "../server/geminiHttpHandler.js";

/**
 * Vercel Serverless Function para /api/gemini con autenticación Firebase y clave oculta en servidor.
 */
export default async function handler(req, res) {
    return manejarPeticionGeminiHttp({
        req,
        res,
        geminiApiKey: process.env.GEMINI_API_KEY,
        firebaseProjectId: process.env.VITE_FIREBASE_PROJECT_ID
    });
}
