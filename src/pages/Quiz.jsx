import React, { useState } from 'react';
import { CheckCircle2, Circle, AlertCircle, RefreshCw, Loader2, BookOpen } from 'lucide-react';
import { generarCuestionarioDesdeTexto } from '../services/gemini';
import { db } from '../firebase/config';
import { doc, getDoc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import { useEffect } from 'react';

const Quiz = () => {
    const { user } = useAuth();
    const [datosCuestionario, setDatosCuestionario] = useState([]);
    const [respuestas, setRespuestas] = useState({});
    const [enviado, setEnviado] = useState(false);
    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState(null);
    const [modeloSeleccionado, setModeloSeleccionado] = useState("gemini-2.5-flash");
    const [documentosDisponibles, setDocumentosDisponibles] = useState([]);
    const [documentosSeleccionados, setDocumentosSeleccionados] = useState([]);
    const [numPreguntas, setNumPreguntas] = useState(5);

    useEffect(() => {
        const cargarApuntes = async () => {
            if (!user) return;
            const docRef = doc(db, 'apuntes', user.uid);
            const docSnap = await getDoc(docRef);
            
            if (docSnap.exists()) {
                const data = docSnap.data();
                if (data.docs && Array.isArray(data.docs)) {
                    setDocumentosDisponibles(data.docs);
                    setDocumentosSeleccionados(data.docs.map(d => d.id)); // Seleccionar todos por defecto
                } else if (data.content) {
                    setDocumentosDisponibles([{ id: 'legacy', name: 'Mis Apuntes', content: data.content }]);
                    setDocumentosSeleccionados(['legacy']);
                }
            }
        };
        cargarApuntes();
    }, [user]);


    const manejarSeleccionOpcion = (idPregunta, indiceOpcion) => {
        if (enviado) return;
        setRespuestas(prev => ({
            ...prev,
            [idPregunta]: indiceOpcion
        }));
    };

    const manejarEnvio = () => {
        setEnviado(true);
    };

    const manejarReinicio = () => {
        setRespuestas({});
        setEnviado(false);
    };

    const obtenerPuntuacion = () => {
        let puntuacion = 0;
        datosCuestionario.forEach(q => {
            if (respuestas[q.id] === q.correct) puntuacion++;
        });
        return puntuacion;
    };

    const manejarGenerarNuevoCuestionario = async () => {
        if (!user) return;
        if (documentosSeleccionados.length === 0) {
            setError("Debes seleccionar al menos un documento para poder generar el test.");
            return;
        }
        
        setCargando(true);
        setError(null);
        setDatosCuestionario([]);
        setRespuestas({});
        setEnviado(false);

        try {
            let textoApuntes = "";
            documentosDisponibles.forEach(d => {
                if (documentosSeleccionados.includes(d.id) && d.content) {
                    textoApuntes += `\n--- Documento: ${d.name || 'Sin nombre'} ---\n${d.content}\n`;
                }
            });

            if (!textoApuntes.trim()) {
                throw new Error("Los documentos seleccionados están vacíos. Añade contenido para generar el test.");
            }

            // 2. Llamar a Gemini
            const cuestionarioGenerado = await generarCuestionarioDesdeTexto(textoApuntes, modeloSeleccionado, parseInt(numPreguntas));
            setDatosCuestionario(cuestionarioGenerado);

        } catch (err) {
            console.error(err);
            setError(err.message);
        } finally {
            setCargando(false);
        }
    };

    return (
        <div className="max-w-3xl mx-auto space-y-8">
            <header className="flex justify-between items-end pb-6 border-b border-gray-200">
                <div>
                    <h2 className="text-3xl font-bold text-gray-800">Autoevaluación</h2>
                </div>
                <div className="flex items-center gap-3">

                    <button
                        onClick={manejarGenerarNuevoCuestionario}
                        disabled={cargando}
                        className="text-blue-600 hover:text-blue-800 font-medium text-sm flex items-center space-x-1 disabled:opacity-50"
                    >
                        <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
                        <span>{cargando ? 'Generando...' : 'Generar nuevo test'}</span>
                    </button>
                </div>
            </header>

            {/* Estado Vacío / Vista Inicial con Configuración */}
            {!cargando && datosCuestionario.length === 0 && !error && (
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 max-w-2xl mx-auto">
                    <div className="text-center mb-8">
                        <div className="bg-indigo-50 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <BookOpen className="w-8 h-8 text-indigo-600" />
                        </div>
                        <h3 className="text-2xl font-bold text-gray-800">Configura tu Examen</h3>
                        <p className="text-gray-500 mt-2">Selecciona los temas que quieres repasar y el número de preguntas para generar un test a medida.</p>
                    </div>

                    <div className="space-y-6">
                        {/* Selector de número de preguntas */}
                        <div className="bg-gray-50 p-5 rounded-2xl border border-gray-100">
                            <label className="block text-sm font-bold text-gray-700 mb-3">Cantidad de preguntas</label>
                            <select 
                                value={numPreguntas} 
                                onChange={(e) => setNumPreguntas(e.target.value)}
                                className="w-full bg-white border border-gray-200 text-gray-700 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium cursor-pointer"
                            >
                                <option value={5}>Test Rápido (5 preguntas)</option>
                                <option value={10}>Test Normal (10 preguntas)</option>
                                <option value={15}>Examen Completo (15 preguntas)</option>
                                <option value={20}>Reto Final (20 preguntas)</option>
                            </select>
                        </div>

                        {/* Selector de documentos */}
                        <div className="bg-gray-50 p-5 rounded-2xl border border-gray-100">
                            <label className="block text-sm font-bold text-gray-700 mb-3 flex justify-between items-center">
                                <span>Temario a incluir en el test</span>
                                <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md">
                                    {documentosSeleccionados.length} seleccionados
                                </span>
                            </label>
                            
                            {documentosDisponibles.length === 0 ? (
                                <div className="text-sm text-yellow-700 bg-yellow-50 p-4 rounded-xl border border-yellow-200 flex items-center gap-3">
                                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                                    No tienes apuntes guardados. Ve a "Mis Apuntes" para añadir documentos primero.
                                </div>
                            ) : (
                                <div className="space-y-2 max-h-56 overflow-y-auto pr-2 custom-scrollbar">
                                    {documentosDisponibles.map(doc => (
                                        <label key={doc.id} className={`flex items-center p-3 border rounded-xl cursor-pointer transition-all ${documentosSeleccionados.includes(doc.id) ? 'bg-white border-indigo-200 shadow-sm' : 'bg-white/50 border-gray-100 hover:bg-white'}`}>
                                            <input 
                                                type="checkbox" 
                                                className="w-5 h-5 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500 transition-all cursor-pointer"
                                                checked={documentosSeleccionados.includes(doc.id)}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setDocumentosSeleccionados([...documentosSeleccionados, doc.id]);
                                                    } else {
                                                        setDocumentosSeleccionados(documentosSeleccionados.filter(id => id !== doc.id));
                                                    }
                                                }}
                                            />
                                            <div className="ml-3 flex-1 overflow-hidden">
                                                <span className="block text-sm font-bold text-gray-800 truncate">{doc.name || 'Documento sin nombre'}</span>
                                                <span className="block text-xs text-gray-400 mt-0.5">{doc.content?.length || 0} caracteres</span>
                                            </div>
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="pt-2 flex justify-center">
                            <button
                                onClick={manejarGenerarNuevoCuestionario}
                                disabled={documentosSeleccionados.length === 0 || documentosDisponibles.length === 0}
                                className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-8 py-4 rounded-2xl font-bold shadow-lg shadow-indigo-200 transition-all active:scale-95 w-full md:w-auto flex items-center justify-center gap-2"
                            >
                                <CheckCircle2 className="w-5 h-5" />
                                Generar Examen Ahora
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Error State */}
            {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
                    <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
                    <p className="text-red-800 font-medium">{error}</p>
                    {error.includes("No tienes apuntes") && (
                        <Link to="/" className="inline-block mt-4 text-indigo-600 font-medium hover:underline flex items-center justify-center gap-2">
                            <BookOpen className="w-4 h-4" /> Ir a Mis Apuntes
                        </Link>
                    )}
                </div>
            )}

            {/* Estado de Carga */}
            {cargando && (
                <div className="text-center py-20">
                    <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
                    <p className="text-gray-600 font-medium text-lg">Analizando tus apuntes...</p>
                    <p className="text-gray-400 text-sm mt-2">Esto puede tomar unos segundos</p>
                </div>
            )}

            {/* Contenido del Cuestionario */}
            {datosCuestionario.length > 0 && (
                <>
                    <div className="space-y-6 animate-fade-in">
                        {datosCuestionario.map((q, idx) => (
                            <div key={idx} className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 transition-all hover:shadow-md">
                                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex">
                                    <span className="text-gray-400 mr-3">{(idx + 1).toString().padStart(2, '0')}.</span>
                                    {q.question}
                                </h3>
                                <div className="space-y-3 pl-8">
                                    {q.options.map((opcion, indOpt) => {
                                        const estaSeleccionada = respuestas[q.id] === indOpt;
                                        const esCorrecta = q.correct === indOpt;

                                        let colorBorde = "border-gray-200";
                                        let colorFondo = "bg-white";
                                        let icono = <Circle className="w-5 h-5 text-gray-300" />;

                                        if (enviado) {
                                            if (esCorrecta) {
                                                colorBorde = "border-green-500";
                                                colorFondo = "bg-green-50";
                                                icono = <CheckCircle2 className="w-5 h-5 text-green-600" />;
                                            } else if (estaSeleccionada && !esCorrecta) {
                                                colorBorde = "border-red-300";
                                                colorFondo = "bg-red-50";
                                                icono = <AlertCircle className="w-5 h-5 text-red-500" />;
                                            }
                                        } else if (estaSeleccionada) {
                                            colorBorde = "border-blue-500";
                                            colorFondo = "bg-blue-50";
                                            icono = <div className="w-5 h-5 rounded-full border-[5px] border-blue-500" />;
                                        }

                                        return (
                                            <button
                                                key={indOpt}
                                                onClick={() => manejarSeleccionOpcion(q.id, indOpt)}
                                                disabled={enviado}
                                                className={`w-full flex items-center p-4 rounded-lg border-2 text-left transition-all ${colorBorde} ${colorFondo} ${!enviado && 'hover:border-blue-300'}`}
                                            >
                                                <div className="flex-shrink-0 mr-3">
                                                    {icono}
                                                </div>
                                                <span className={`text-gray-700 ${enviado && esCorrecta ? 'font-medium text-green-900' : ''}`}>{opcion}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="sticky bottom-6 flex justify-end">
                        {!enviado ? (
                            <button
                                onClick={manejarEnvio}
                                disabled={Object.keys(respuestas).length !== datosCuestionario.length}
                                className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white px-8 py-3 rounded-full shadow-lg font-bold text-lg transition-transform hover:-translate-y-1 active:translate-y-0"
                            >
                                Corregir Test
                            </button>
                        ) : (
                            <div className="bg-gray-800 text-white px-6 py-4 rounded-full shadow-xl flex items-center space-x-6 animate-fade-in-up">
                                <div>
                                    <span className="text-gray-400 text-sm uppercase font-bold tracking-wider">Tu Puntuación</span>
                                    <div className="text-3xl font-bold leading-none">{obtenerPuntuacion()} / {datosCuestionario.length}</div>
                                </div>
                                <button
                                    onClick={manejarGenerarNuevoCuestionario}
                                    className="bg-white text-gray-900 hover:bg-gray-100 px-4 py-2 rounded-lg font-semibold text-sm transition-colors"
                                >
                                    Nuevo Test
                                </button>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};

export default Quiz;
