import crypto from "node:crypto";
import { ejecutarAccionGemini } from "../functions/geminiCore.js";

const MAX_BODY_BYTES = 256 * 1024;
const CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let certsCache = { certs: null, expiresAt: 0 };

const enviarJson = (res, statusCode, payload) => {
    res.statusCode = statusCode;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(payload));
};

const leerCuerpoJson = (req) => {
    if (req.body !== undefined) {
        if (typeof req.body === "string") {
            try {
                return Promise.resolve(req.body ? JSON.parse(req.body) : {});
            } catch {
                return Promise.reject(Object.assign(new Error("Cuerpo JSON inválido."), { statusCode: 400 }));
            }
        }
        return Promise.resolve(req.body || {});
    }

    return new Promise((resolve, reject) => {
        let tamano = 0;
        const fragmentos = [];

        req.on("data", (chunk) => {
            tamano += chunk.length;
            if (tamano > MAX_BODY_BYTES) {
                reject(Object.assign(new Error("La petición supera el tamaño máximo permitido."), { statusCode: 413 }));
                req.destroy();
                return;
            }
            fragmentos.push(chunk);
        });

        req.on("end", () => {
            try {
                const texto = Buffer.concat(fragmentos).toString("utf-8");
                resolve(texto ? JSON.parse(texto) : {});
            } catch {
                reject(Object.assign(new Error("Cuerpo JSON inválido."), { statusCode: 400 }));
            }
        });

        req.on("error", () => {
            reject(Object.assign(new Error("Error leyendo la petición."), { statusCode: 400 }));
        });
    });
};

const decodificarBase64Url = (texto) => {
    const normalizado = texto.replace(/-/g, "+").replace(/_/g, "/");
    const padding = (4 - (normalizado.length % 4)) % 4;
    return Buffer.from(normalizado + "=".repeat(padding), "base64");
};

const obtenerCertificadosGoogle = async () => {
    const ahora = Date.now();
    if (certsCache.certs && ahora < certsCache.expiresAt) {
        return certsCache.certs;
    }

    const respuesta = await fetch(CERTS_URL);
    if (!respuesta.ok) {
        throw Object.assign(new Error("No se pudieron validar las credenciales de sesión."), { statusCode: 503 });
    }

    const cacheControl = respuesta.headers.get("cache-control") || "";
    const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
    const ttlMs = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) * 1000 : 300000;

    const certs = await respuesta.json();
    certsCache = { certs, expiresAt: ahora + ttlMs };
    return certs;
};

/**
 * Verifica criptográficamente un Firebase ID Token usando los certificados públicos de Google.
 */
export const verificarTokenFirebase = async (token, firebaseProjectId) => {
    if (!firebaseProjectId) {
        throw Object.assign(new Error("Falta VITE_FIREBASE_PROJECT_ID en la configuración del servidor."), { statusCode: 500 });
    }

    const partes = token.split(".");
    if (partes.length !== 3) {
        throw Object.assign(new Error("Token de sesión inválido."), { statusCode: 401 });
    }

    let header;
    let payload;
    try {
        header = JSON.parse(decodificarBase64Url(partes[0]).toString("utf-8"));
        payload = JSON.parse(decodificarBase64Url(partes[1]).toString("utf-8"));
    } catch {
        throw Object.assign(new Error("Token de sesión malformado."), { statusCode: 401 });
    }

    if (header?.alg !== "RS256" || typeof header?.kid !== "string") {
        throw Object.assign(new Error("Algoritmo de token no permitido."), { statusCode: 401 });
    }

    const certs = await obtenerCertificadosGoogle();
    const certificado = certs?.[header.kid];
    if (!certificado) {
        throw Object.assign(new Error("Certificado de sesión no reconocido."), { statusCode: 401 });
    }

    const verificador = crypto.createVerify("RSA-SHA256");
    verificador.update(`${partes[0]}.${partes[1]}`);
    verificador.end();

    const firmaValida = verificador.verify(certificado, decodificarBase64Url(partes[2]));
    if (!firmaValida) {
        throw Object.assign(new Error("Firma de sesión inválida."), { statusCode: 401 });
    }

    const ahoraSeg = Math.floor(Date.now() / 1000);
    const emisorEsperado = `https://securetoken.google.com/${firebaseProjectId}`;

    if (
        typeof payload?.exp !== "number" ||
        payload.exp <= ahoraSeg ||
        typeof payload?.iat !== "number" ||
        payload.iat > ahoraSeg + 300 ||
        payload.aud !== firebaseProjectId ||
        payload.iss !== emisorEsperado ||
        typeof payload?.sub !== "string" ||
        !payload.sub
    ) {
        throw Object.assign(new Error("Sesión inválida o expirada."), { statusCode: 401 });
    }
};

/**
 * Procesa una petición HTTP POST autenticada hacia /api/gemini (compartido por Vite Dev y Vercel).
 */
export const manejarPeticionGeminiHttp = async ({ req, res, geminiApiKey, firebaseProjectId }) => {
    if (req.method !== "POST") {
        return enviarJson(res, 405, { error: "Método no permitido." });
    }

    const authHeader = req.headers.authorization;
    if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
        return enviarJson(res, 401, { error: "Autenticación requerida." });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
        return enviarJson(res, 401, { error: "Autenticación requerida." });
    }

    try {
        await verificarTokenFirebase(token, firebaseProjectId);
        const body = await leerCuerpoJson(req);
        const resultado = await ejecutarAccionGemini({
            claveApi: geminiApiKey,
            body
        });
        return enviarJson(res, 200, resultado);
    } catch (error) {
        const status = error?.statusCode || 400;
        return enviarJson(res, status, {
            error: error?.message || "Error al procesar la solicitud de IA."
        });
    }
};
