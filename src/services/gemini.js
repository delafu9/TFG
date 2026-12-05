import { auth } from "../firebase/config";

const ENDPOINT_GEMINI = import.meta.env.VITE_GEMINI_PROXY_URL || "/api/gemini";

const realizarPeticionSeguraIA = async (payload) => {
    const usuarioActual = auth.currentUser;
    if (!usuarioActual) {
        throw new Error("Debes iniciar sesión para utilizar las funciones de IA.");
    }

    const token = await usuarioActual.getIdToken();

    const respuesta = await fetch(ENDPOINT_GEMINI, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
    });

    let datos = null;
    try {
        datos = await respuesta.json();
    } catch {
        datos = null;
    }

    if (!respuesta.ok) {
        throw new Error(datos?.error || "No se pudo completar la petición con el servicio de IA.");
    }

    return datos;
};

/**
 * Solicita al backend seguro la generación de un cuestionario a partir de apuntes.
 */
export const generarCuestionarioDesdeTexto = async (texto, idModelo = "gemini-2.5-flash", numPreguntas = 5) => {
    if (!texto || texto.trim().length < 50) {
        throw new Error("El texto de los apuntes es demasiado corto para generar un test.");
    }

    const datos = await realizarPeticionSeguraIA({
        action: "quiz",
        texto,
        idModelo,
        numPreguntas
    });

    if (!Array.isArray(datos?.questions)) {
        throw new Error("Respuesta inválida del servidor al generar el cuestionario.");
    }

    return datos.questions;
};

/**
 * Solicita al backend seguro una respuesta del tutor virtual sobre los apuntes.
 */
export const obtenerRespuestaTutor = async (textoContexto, _historial, mensajeNuevo, idModelo = "gemini-2.5-flash") => {
    try {
        const datos = await realizarPeticionSeguraIA({
            action: "tutor",
            textoContexto,
            mensajeNuevo,
            idModelo
        });

        if (typeof datos?.reply !== "string") {
            throw new Error("Respuesta inválida del servidor.");
        }

        return datos.reply;
    } catch (error) {
        console.error("Error en obtenerRespuestaTutor:", error);
        return "Lo siento, tuve un problema al procesar tu pregunta. Por favor verifica tu conexión o inténtalo más tarde.";
    }
};
