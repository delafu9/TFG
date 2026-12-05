import { GoogleGenerativeAI } from "@google/generative-ai";

export const MODELOS_PERMITIDOS = [
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-1.5-flash"
];

export const MODELO_POR_DEFECTO = "gemini-2.5-flash";
const MAX_LONGITUD_TEXTO_NOTAS = 100000;
const MAX_LONGITUD_PREGUNTA = 2000;
const MIN_LONGITUD_TEXTO_QUIZ = 50;

/**
 * Valida y normaliza el identificador del modelo contra una lista blanca.
 */
export const resolverModeloSeguro = (idModelo) => {
    if (typeof idModelo === "string" && MODELOS_PERMITIDOS.includes(idModelo)) {
        return idModelo;
    }
    return MODELO_POR_DEFECTO;
};

/**
 * Extrae y valida estrictamente el esquema del cuestionario devuelto por la IA.
 */
export const parsearYValidarCuestionario = (textoRespuesta) => {
    if (typeof textoRespuesta !== "string") {
        throw new Error("Respuesta vacía de la IA.");
    }

    const coincidenciaJson = textoRespuesta.match(/\[[\s\S]*\]/);
    if (!coincidenciaJson) {
        throw new Error("La IA no devolvió un formato válido (JSON Array).");
    }

    let preguntas;
    try {
        preguntas = JSON.parse(coincidenciaJson[0]);
    } catch {
        throw new Error("Error de sintaxis en el JSON generado por la IA.");
    }

    if (!Array.isArray(preguntas) || preguntas.length === 0) {
        throw new Error("El cuestionario generado no contiene preguntas válidas.");
    }

    return preguntas.map((item, indice) => {
        const opcionesValidas =
            Array.isArray(item?.options) &&
            item.options.length === 4 &&
            item.options.every((opt) => typeof opt === "string");

        const indiceCorrectoValido =
            Number.isInteger(item?.correct) &&
            item.correct >= 0 &&
            item.correct <= 3;

        if (typeof item?.question !== "string" || !opcionesValidas || !indiceCorrectoValido) {
            throw new Error("Una o más preguntas generadas no cumplen el formato esperado.");
        }

        return {
            id: typeof item.id === "number" ? item.id : indice + 1,
            question: item.question,
            options: item.options,
            correct: item.correct
        };
    });
};

/**
 * Genera un cuestionario tipo test a partir de apuntes usando Gemini en servidor.
 */
export const generarCuestionarioEnServidor = async ({
    claveApi,
    texto,
    idModelo = MODELO_POR_DEFECTO,
    numPreguntas = 5
}) => {
    if (!claveApi) {
        throw new Error("Servicio de IA no configurado en el servidor.");
    }
    if (typeof texto !== "string" || texto.trim().length < MIN_LONGITUD_TEXTO_QUIZ) {
        throw new Error("El texto de los apuntes es demasiado corto para generar un test.");
    }
    if (texto.length > MAX_LONGITUD_TEXTO_NOTAS) {
        throw new Error("El texto seleccionado supera el límite máximo permitido.");
    }

    const cantidadSegura = Math.min(Math.max(parseInt(numPreguntas, 10) || 5, 1), 20);
    const modeloSeguro = resolverModeloSeguro(idModelo);

    const cliente = new GoogleGenerativeAI(claveApi);
    const modelo = cliente.getGenerativeModel({ model: modeloSeguro });

    const prompt = `
        Actúa como un profesor experto. Basándote ÚNICAMENTE en el siguiente texto de apuntes, genera un examen tipo test de ${cantidadSegura} preguntas.

        Formato de salida requerido OBLIGATORIO: JSON Array.
        Estructura de cada objeto:
        {
            "id": number,
            "question": "string",
            "options": ["string", "string", "string", "string"],
            "correct": index (0-3)
        }

        Texto de los apuntes (LONGITUD: ${texto.length} caracteres):
        "${texto}"
    `;

    try {
        const resultado = await modelo.generateContent(prompt);
        const textoRespuesta = resultado.response.text();
        return parsearYValidarCuestionario(textoRespuesta);
    } catch (error) {
        const mensaje = error?.message || "";
        if (mensaje.includes("429")) {
            throw new Error("Cuota excedida: Has superado el límite gratuito de Gemini por hoy.");
        }
        if (mensaje.toLowerCase().includes("key") || mensaje.toLowerCase().includes("auth")) {
            throw new Error("Error de autenticación con el servicio de IA.");
        }
        throw new Error(mensaje || "No se pudo generar el cuestionario.");
    }
};

/**
 * Genera una respuesta del tutor virtual basándose en los apuntes del estudiante.
 */
export const obtenerRespuestaTutorEnServidor = async ({
    claveApi,
    textoContexto,
    mensajeNuevo,
    idModelo = MODELO_POR_DEFECTO
}) => {
    if (!claveApi) {
        throw new Error("Servicio de IA no configurado en el servidor.");
    }
    if (typeof textoContexto !== "string" || !textoContexto.trim()) {
        throw new Error("Debes proporcionar apuntes como contexto.");
    }
    if (textoContexto.length > MAX_LONGITUD_TEXTO_NOTAS) {
        throw new Error("El contexto seleccionado supera el límite máximo permitido.");
    }
    if (typeof mensajeNuevo !== "string" || !mensajeNuevo.trim()) {
        throw new Error("La pregunta no puede estar vacía.");
    }
    if (mensajeNuevo.length > MAX_LONGITUD_PREGUNTA) {
        throw new Error("La pregunta supera la longitud máxima permitida.");
    }

    const modeloSeguro = resolverModeloSeguro(idModelo);
    const cliente = new GoogleGenerativeAI(claveApi);
    const modelo = cliente.getGenerativeModel({ model: modeloSeguro });

    const prompt = `
        Eres un Tutor Virtual amigable y experto para una plataforma de estudio IA.
        Tu objetivo es ayudar al estudiante a comprender sus apuntes.

        Contexto (Apuntes del estudiante):
        "${textoContexto}"

        Instrucciones:
        1. Responde a la pregunta del estudiante basándote PRINCIPALMENTE en el contexto proporcionado.
        2. Si la respuesta no está en los apuntes, indícalo educadamente y aporta conocimiento general breve, pero avisa que no está en sus notas.
        3. Sé conciso, motivador y claro.

        Pregunta del estudiante: "${mensajeNuevo}"
    `;

    const resultado = await modelo.generateContent(prompt);
    return resultado.response.text();
};

/**
 * Despacha la petición de IA validando el tipo de acción solicitada.
 */
export const ejecutarAccionGemini = async ({ claveApi, body }) => {
    const { action, texto, textoContexto, mensajeNuevo, idModelo, numPreguntas } = body || {};

    if (action === "quiz") {
        const questions = await generarCuestionarioEnServidor({
            claveApi,
            texto,
            idModelo,
            numPreguntas
        });
        return { questions };
    }

    if (action === "tutor") {
        const reply = await obtenerRespuestaTutorEnServidor({
            claveApi,
            textoContexto,
            mensajeNuevo,
            idModelo
        });
        return { reply };
    }

    const errorAccion = new Error("Acción de IA no soportada.");
    errorAccion.statusCode = 400;
    throw errorAccion;
};
