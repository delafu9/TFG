import { manejarPeticionGeminiHttp } from "./geminiHttpHandler.js";

/**
 * Crea el middleware de Vite para atender /api/gemini en desarrollo local sin exponer GEMINI_API_KEY al navegador.
 */
export const crearMiddlewareGeminiDev = ({ geminiApiKey, firebaseProjectId }) => {
    return async (req, res, next) => {
        if (!req.url?.startsWith("/api/gemini")) {
            return next();
        }
        return manejarPeticionGeminiHttp({
            req,
            res,
            geminiApiKey,
            firebaseProjectId
        });
    };
};
