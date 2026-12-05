import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Trash2, Loader2, BookX, Settings, CheckSquare } from 'lucide-react';
import { obtenerRespuestaTutor } from '../services/gemini';
import { db } from '../firebase/config';
import { doc, getDoc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';

const Chat = () => {
    const { user } = useAuth();
    const [mensajes, setMensajes] = useState([
        { id: 1, role: 'ai', text: '¡Hola! Soy tu tutor virtual. ¿En qué puedo ayudarte hoy con tus estudios?' }
    ]);
    const [textoEntrada, setTextoEntrada] = useState('');
    const [estaEscribiendo, setEstaEscribiendo] = useState(false);
    const [tieneApuntes, setTieneApuntes] = useState(null); // null checking, false no, true yes
    const finMensajesRef = useRef(null);
    const [modeloSeleccionado, setModeloSeleccionado] = useState("gemini-2.5-flash");
    const [documentosDisponibles, setDocumentosDisponibles] = useState([]);
    const [documentosSeleccionados, setDocumentosSeleccionados] = useState([]);
    const [mostrarConfiguracion, setMostrarConfiguracion] = useState(false);



    // Verificar y cargar apuntes al montar
    useEffect(() => {
        const cargarApuntes = async () => {
            if (!user) return;
            const docRef = doc(db, 'apuntes', user.uid);
            const docSnap = await getDoc(docRef);
            
            if (docSnap.exists()) {
                const data = docSnap.data();
                if (data.docs && Array.isArray(data.docs) && data.docs.length > 0) {
                    setTieneApuntes(true);
                    setDocumentosDisponibles(data.docs);
                    setDocumentosSeleccionados(data.docs.map(d => d.id)); // Seleccionar todos por defecto
                } else if (data.content && data.content.length > 0) {
                    setTieneApuntes(true);
                    setDocumentosDisponibles([{ id: 'legacy', name: 'Mis Apuntes', content: data.content }]);
                    setDocumentosSeleccionados(['legacy']);
                } else {
                    setTieneApuntes(false);
                }
            } else {
                setTieneApuntes(false);
            }
        };
        cargarApuntes();
    }, [user]);

    const desplazarAbajo = () => {
        finMensajesRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        desplazarAbajo();
    }, [mensajes, estaEscribiendo]);

    const manejarEnvioMensaje = async (e) => {
        e.preventDefault();
        if (!textoEntrada.trim() || !user) return;

        if (tieneApuntes === false) {
            setMensajes(prev => [...prev, {
                id: Date.now(),
                role: 'ai',
                text: 'Parece que aún no tienes apuntes guardados. Por favor, ve a la sección "Mis Apuntes" y añade contenido para que pueda ayudarte.'
            }]);
            setTextoEntrada('');
            return;
        }

        const mensajeNuevo = {
            id: Date.now(),
            role: 'user',
            text: textoEntrada
        };

        setMensajes(prev => [...prev, mensajeNuevo]);
        setTextoEntrada('');
        setEstaEscribiendo(true);

        try {
            let textoApuntes = "";
            documentosDisponibles.forEach(d => {
                if (documentosSeleccionados.includes(d.id) && d.content) {
                    textoApuntes += `\n--- Documento: ${d.name || 'Sin nombre'} ---\n${d.content}\n`;
                }
            });

            if (!textoApuntes.trim()) {
                setMensajes(prev => [...prev, {
                    id: Date.now() + 1,
                    role: 'ai',
                    text: '⚠️ Por favor, selecciona al menos un documento en la Configuración de Contexto (arriba a la derecha) para que pueda ayudarte.'
                }]);
                setEstaEscribiendo(false);
                return;
            }

            const respuestaAiTexto = await obtenerRespuestaTutor(textoApuntes, mensajes, mensajeNuevo.text, modeloSeleccionado);

            const mensajeAi = {
                id: Date.now() + 1,
                role: 'ai',
                text: respuestaAiTexto
            };
            setMensajes(prev => [...prev, mensajeAi]);

        } catch (error) {
            console.error(error);
            setMensajes(prev => [...prev, {
                id: Date.now() + 1,
                role: 'ai',
                text: 'Lo siento, hubo un error al procesar tu solicitud. Inténtalo de nuevo.'
            }]);
        } finally {
            setEstaEscribiendo(false);
        }
    };

    const limpiarChat = () => {
        setMensajes([{ id: 1, role: 'ai', text: '¡Hola! Soy tu tutor virtual. Chat reiniciado.' }]);
    };

    return (
        <div className="max-w-4xl mx-auto h-[calc(100vh-8rem)] flex flex-col bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">

            {/* Header */}
            <div className="bg-white border-b border-gray-100 p-4 flex justify-between items-center shadow-sm z-10">
                <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center">
                        <Bot className="w-6 h-6 text-indigo-600" />
                    </div>
                    <div>
                        <h3 className="font-bold text-gray-800">Tutor Virtual</h3>
                        <span className="flex items-center text-xs text-green-500 font-medium">
                            <span className="w-1.5 h-1.5 bg-green-500 rounded-full mr-1"></span> en línea
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setMostrarConfiguracion(!mostrarConfiguracion)}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${mostrarConfiguracion ? 'bg-indigo-100 text-indigo-700' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'}`}
                        title="Configurar Contexto"
                    >
                        <Settings className="w-4 h-4" />
                        <span className="hidden sm:inline">Contexto</span>
                    </button>
                    <button
                        onClick={limpiarChat}
                        className="text-gray-400 hover:text-red-500 transition-colors p-2 rounded-full hover:bg-red-50"
                        title="Borrar chat"
                    >
                        <Trash2 className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* Panel de Configuración de Contexto */}
            {mostrarConfiguracion && tieneApuntes && (
                <div className="bg-indigo-50/50 border-b border-indigo-100 p-4 animate-fade-in shadow-inner z-0">
                    <div className="flex justify-between items-center mb-3">
                        <h4 className="text-sm font-bold text-indigo-900 flex items-center gap-2">
                            <CheckSquare className="w-4 h-4 text-indigo-600" />
                            Selecciona los apuntes que el Tutor debe leer:
                        </h4>
                        <span className="text-xs font-semibold bg-indigo-200 text-indigo-800 px-2 py-0.5 rounded-full">
                            {documentosSeleccionados.length} seleccionados
                        </span>
                    </div>
                    
                    <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto custom-scrollbar">
                        {documentosDisponibles.map(doc => (
                            <label 
                                key={doc.id} 
                                className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-all text-sm ${documentosSeleccionados.includes(doc.id) ? 'bg-white border-indigo-300 shadow-sm text-indigo-900' : 'bg-white/50 border-gray-200 text-gray-500 hover:bg-white'}`}
                            >
                                <input 
                                    type="checkbox" 
                                    className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500 cursor-pointer"
                                    checked={documentosSeleccionados.includes(doc.id)}
                                    onChange={(e) => {
                                        if (e.target.checked) {
                                            setDocumentosSeleccionados([...documentosSeleccionados, doc.id]);
                                        } else {
                                            setDocumentosSeleccionados(documentosSeleccionados.filter(id => id !== doc.id));
                                        }
                                    }}
                                />
                                <span className="font-medium truncate max-w-[150px]">{doc.name || 'Sin nombre'}</span>
                            </label>
                        ))}
                    </div>
                </div>
            )}

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-gray-50/50">

                {/* Advertencia si no hay apuntes */}
                {tieneApuntes === false && (
                    <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-xl flex items-start gap-3 mb-4">
                        <BookX className="w-5 h-5 text-yellow-600 mt-0.5" />
                        <div>
                            <h4 className="text-yellow-800 font-semibold text-sm">Sin apuntes detectados</h4>
                            <p className="text-yellow-700 text-sm mt-1">
                                Para que pueda ayudarte mejor, necesito que guardes información en <Link to="/" className="underline font-medium">Mis Apuntes</Link>.
                            </p>
                        </div>
                    </div>
                )}

                {mensajes.map((mensaje) => (
                    <div
                        key={mensaje.id}
                        className={`flex ${mensaje.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                        <div className={`flex max-w-[80%] md:max-w-[70%] ${mensaje.role === 'user' ? 'flex-row-reverse space-x-reverse' : 'flex-row'} items-end space-x-2`}>

                            <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ${mensaje.role === 'user' ? 'bg-blue-100' : 'bg-indigo-100'}`}>
                                {mensaje.role === 'user' ? <User className="w-4 h-4 text-blue-600" /> : <Bot className="w-4 h-4 text-indigo-600" />}
                            </div>

                            <div
                                className={`p-4 rounded-2xl shadow-sm text-sm leading-relaxed ${mensaje.role === 'user'
                                    ? 'bg-blue-600 text-white rounded-br-none'
                                    : 'bg-white text-gray-700 border border-gray-100 rounded-bl-none'
                                    }`}
                            >
                                {mensaje.text}
                            </div>
                        </div>
                    </div>
                ))}

                {estaEscribiendo && (
                    <div className="flex justify-start">
                        <div className="flex flex-row items-end space-x-2">
                            <div className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center bg-indigo-100">
                                <Bot className="w-4 h-4 text-indigo-600" />
                            </div>
                            <div className="bg-white p-4 rounded-2xl rounded-bl-none border border-gray-100 shadow-sm">
                                <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                            </div>
                        </div>
                    </div>
                )}

                <div ref={finMensajesRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-white border-t border-gray-100">
                <form onSubmit={manejarEnvioMensaje} className="flex gap-4 items-center">
                    <input
                        type="text"
                        className="flex-1 bg-gray-100 text-gray-800 border-0 rounded-full px-6 py-3 focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all outline-none pb-3"
                        placeholder="Escribe tu pregunta sobre el temario..."
                        value={textoEntrada}
                        onChange={(e) => setTextoEntrada(e.target.value)}
                    />
                    <button
                        type="submit"
                        disabled={!textoEntrada.trim() || estaEscribiendo}
                        className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white p-3 rounded-full shadow-md transition-all transform active:scale-95 flex items-center justify-center"
                    >
                        <Send className="w-5 h-5 ml-0.5" />
                    </button>
                </form>
                <div className="text-center mt-2">
                    <p className="text-xs text-gray-400">La IA (Gemini) puede cometer errores. Verifica la información.</p>
                </div>
            </div>
        </div>
    );
};

export default Chat;
