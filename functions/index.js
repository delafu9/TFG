import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { onRequest } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { ejecutarAccionGemini } from "./geminiCore.js";

initializeApp();

const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");

const extraerBearerToken = (cabeceraAuth) => {
    if (typeof cabeceraAuth !== "string" || !cabeceraAuth.startsWith("Bearer ")) {
        return null;
    }
    const token = cabeceraAuth.slice(7).trim();
    return token || null;
};

/**
 * Endpoint HTTP seguro para invocar Gemini desde el frontend autenticado.
 */
export const geminiApi = onRequest(
    {
        secrets: [GEMINI_API_KEY],
        cors: false,
        maxInstances: 10
    },
    async (req, res) => {
        if (req.method !== "POST") {
            res.status(405).json({ error: "Método no permitido." });
            return;
        }

        const token = extraerBearerToken(req.headers.authorization);
        if (!token) {
            res.status(401).json({ error: "Autenticación requerida." });
            return;
        }

        try {
            await getAuth().verifyIdToken(token);
        } catch {
            res.status(401).json({ error: "Sesión inválida o expirada." });
            return;
        }

        try {
            const resultado = await ejecutarAccionGemini({
                claveApi: GEMINI_API_KEY.value(),
                body: req.body
            });
            res.status(200).json(resultado);
        } catch (error) {
            const status = error?.statusCode || 400;
            res.status(status).json({ error: error?.message || "Error al procesar la solicitud de IA." });
        }
    }
);
