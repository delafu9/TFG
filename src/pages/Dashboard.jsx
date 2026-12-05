import React, { useState, useEffect } from 'react';
import { Save, Sparkles, Loader2, UploadCloud, FileText, FileType, Trash2, Plus, Check } from 'lucide-react';
import { db } from '../firebase/config';
import { 
    doc, 
    setDoc, 
    onSnapshot,
    serverTimestamp 
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import * as pdfjsLib from 'pdfjs-dist';

// Configurar el worker de PDF.js para Vite
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const EXTENSIONES_PERMITIDAS = ['.pdf', '.txt', '.md'];
const TAMANO_MAX_ARCHIVO_BYTES = 5 * 1024 * 1024;
const MAX_CARACTERES_DOCUMENTO = 100000;

const esArchivoPermitido = (nombreArchivo) => {
    const nombreMinusculas = (nombreArchivo || '').toLowerCase();
    return EXTENSIONES_PERMITIDAS.some((ext) => nombreMinusculas.endsWith(ext));
};

const Dashboard = () => {
    const { user } = useAuth();
    const [documentos, setDocumentos] = useState([]);
    const [idDocActivo, setIdDocActivo] = useState(null);
    const [nombreTemp, setNombreTemp] = useState('');
    const [contenidoTemp, setContenidoTemp] = useState('');
    const [guardando, setGuardando] = useState(false);
    const [cargando, setCargando] = useState(true);
    const [estaArrastrando, setEstaArrastrando] = useState(false);
    const [procesandoArchivo, setProcesandoArchivo] = useState(false);
    const [error, setError] = useState(null);

    // 1. Cargar biblioteca de documentos (Snapshot de un único documento)
    useEffect(() => {
        if (!user) return;

        const docRef = doc(db, 'apuntes', user.uid);

        const unsubscribe = onSnapshot(docRef, 
            (snapshot) => {
                try {
                    if (snapshot.exists()) {
                        const data = snapshot.data();
                        
                        // Si ya tiene la nueva estructura 'docs'
                        if (data.docs && Array.isArray(data.docs)) {
                            setDocumentos(data.docs);
                            // Seleccionar el primero si no hay activo
                            if (data.docs.length > 0 && !idDocActivo) {
                                setIdDocActivo(data.docs[0].id);
                                setNombreTemp(data.docs[0].name || '');
                                setContenidoTemp(data.docs[0].content || '');
                            }
                        } 
                        // Migración automática de formato viejo (solo 'content')
                        else if (data.content && typeof data.content === 'string') {
                            console.log("Migrando apuntes antiguos...");
                            const docMigrado = {
                                id: 'migrado-' + Date.now(),
                                name: "Mis Apuntes",
                                content: data.content,
                                createdAt: new Date().toISOString()
                            };
                            const nuevosDocs = [docMigrado];
                            setDocumentos(nuevosDocs);
                            setIdDocActivo(docMigrado.id);
                            setContenidoTemp(docMigrado.content);
                            
                            // Guardar inmediatamente el nuevo formato
                            setDoc(docRef, { docs: nuevosDocs, updatedAt: serverTimestamp() }, { merge: true });
                        }
                    } else {
                        // Documento no existe aún
                        setDocumentos([]);
                    }
                } catch (err) {
                    console.error("Error procesando datos de apuntes:", err);
                    setError("Error al cargar tus apuntes.");
                } finally {
                    setCargando(false);
                }
            }, 
            (err) => {
                console.error("Error en suscripción Firestore:", err);
                setError("No se pudieron cargar tus apuntes por permisos insuficientes o error de conexión.");
                setCargando(false);
            }
        );

        return () => unsubscribe();
    }, [user]);

    // 2. Manejar cambio de documento activo
    const seleccionarDocumento = (id) => {
        const docEncontrado = documentos.find(d => d.id === id);
        if (docEncontrado) {
            setIdDocActivo(id);
            setNombreTemp(docEncontrado.name || '');
            setContenidoTemp(docEncontrado.content || '');
            setError(null);
        }
    };

    const manejarGuardado = async () => {
        if (!user || !idDocActivo) return;
        setGuardando(true);
        try {
            const nuevosDocumentos = documentos.map(doc => 
                doc.id === idDocActivo ? { ...doc, name: nombreTemp, content: contenidoTemp, updatedAt: new Date().toISOString() } : doc
            );
            
            const docRef = doc(db, 'apuntes', user.uid);
            await setDoc(docRef, {
                docs: nuevosDocumentos,
                updatedAt: serverTimestamp()
            }, { merge: true });
            
            console.log('Biblioteca actualizada correctamente');
        } catch (error) {
            console.error("Error al guardar:", error);
            alert("No se pudieron guardar los cambios. Inténtalo de nuevo.");
        } finally {
            setGuardando(false);
        }
    };

    const manejarBorrado = async (id, e) => {
        e.stopPropagation();
        if (!window.confirm("¿Estás seguro de que quieres borrar esta tarjeta?")) return;
        
        try {
            const nuevosDocumentos = documentos.filter(doc => doc.id !== id);
            const docRef = doc(db, 'apuntes', user.uid);
            await setDoc(docRef, {
                docs: nuevosDocumentos,
                updatedAt: serverTimestamp()
            }, { merge: true });
            
            if (idDocActivo === id) {
                setIdDocActivo(null);
                setContenidoTemp('');
            }
        } catch (error) {
            console.error("Error al borrar:", error);
        }
    };

    const crearNuevoDocumento = async () => {
        if (!user) return;
        const nuevoDoc = {
            id: 'doc-' + Date.now(),
            name: "Nuevo Apunte",
            content: "",
            createdAt: new Date().toISOString()
        };
        
        const nuevosDocs = [...documentos, nuevoDoc];
        const docRef = doc(db, 'apuntes', user.uid);
        try {
            await setDoc(docRef, { docs: nuevosDocs, updatedAt: serverTimestamp() }, { merge: true });
            setIdDocActivo(nuevoDoc.id);
            setNombreTemp(nuevoDoc.name);
            setContenidoTemp("");
        } catch (err) {
            console.error("Error al crear:", err);
        }
    };

    const extraerTextoDePDF = async (archivo) => {
        try {
            const arrayBuffer = await archivo.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
            let textoCompleto = '';
            for (let i = 1; i <= pdf.numPages; i++) {
                const pagina = await pdf.getPage(i);
                const contenidoTexto = await pagina.getTextContent();
                let textoPagina = contenidoTexto.items.map(item => item.str).join(' ');
                // Limpiamos los caracteres raros () que suelen salir en los índices de los PDFs
                textoPagina = textoPagina.replace(/\uFFFD/g, '.');
                textoCompleto += `\n[Página ${i}]\n${textoPagina}\n`;
            }
            return textoCompleto;
        } catch (error) {
            console.error("Error al parsear PDF:", error);
            throw new Error("No se pudo leer el archivo PDF.");
        }
    };

    const manejarSoltar = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        setEstaArrastrando(false);

        const archivos = Array.from(e.dataTransfer.files);
        if (archivos.length === 0) return;

        setProcesandoArchivo(true);
        let nuevosDocsCola = [...documentos];

        for (const archivo of archivos) {
            try {
                if (!esArchivoPermitido(archivo.name)) {
                    throw new Error("Formato no permitido. Solo se aceptan archivos PDF, TXT o MD.");
                }
                if (archivo.size > TAMANO_MAX_ARCHIVO_BYTES) {
                    throw new Error("El archivo supera el tamaño máximo permitido (5 MB).");
                }

                let contenido = '';
                if (archivo.type === 'application/pdf' || archivo.name.toLowerCase().endsWith('.pdf')) {
                    contenido = await extraerTextoDePDF(archivo);
                } else {
                    contenido = await archivo.text();
                }

                if (contenido.length > MAX_CARACTERES_DOCUMENTO) {
                    contenido = contenido.slice(0, MAX_CARACTERES_DOCUMENTO);
                }

                if (contenido) {
                    nuevosDocsCola.push({
                        id: 'file-' + Date.now() + Math.random().toString(36).slice(2, 7),
                        name: archivo.name,
                        content: contenido,
                        createdAt: new Date().toISOString()
                    });
                }
            } catch (err) {
                alert(`Error al procesar ${archivo.name}: ${err.message}`);
            }
        }
        
        try {
            if (nuevosDocsCola.length > documentos.length && user) {
                const docRef = doc(db, 'apuntes', user.uid);
                await setDoc(docRef, { docs: nuevosDocsCola, updatedAt: serverTimestamp() }, { merge: true });
            }
        } catch (err) {
            console.error("Error guardando archivos importados:", err);
            alert("No se pudieron guardar los archivos importados.");
        } finally {
            setProcesandoArchivo(false);
        }
    };

    if (error) {
        return (
            <div className="flex flex-col h-full items-center justify-center py-20 text-center">
                <div className="bg-red-50 p-8 rounded-3xl border border-red-100 max-w-lg shadow-sm">
                    <p className="text-red-600 font-bold text-lg mb-2">¡Ups! Algo salió mal</p>
                    <p className="text-red-500 text-sm mb-6">{error}</p>
                    <button 
                        onClick={() => window.location.reload()}
                        className="bg-red-600 hover:bg-red-700 text-white px-8 py-3 rounded-xl font-bold transition-all shadow-lg active:scale-95"
                    >
                        Reintentar cargar mis apuntes
                    </button>
                    <p className="text-gray-400 text-xs mt-6 italic">Asegúrate de haber guardado tus cambios antes de reintentar.</p>
                </div>
            </div>
        );
    }

    if (cargando) {
        return (
            <div className="flex h-full items-center justify-center py-20">
                <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <header className="flex justify-between items-center mb-4">
                <div>
                    <h2 className="text-3xl font-bold text-gray-800 tracking-tight">Mi Biblioteca de Estudio</h2>
                    <p className="text-gray-500 mt-1">Organiza tus apuntes en tarjetas independientes</p>
                </div>
                <button
                    onClick={crearNuevoDocumento}
                    className="flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl transition-all shadow-lg hover:shadow-indigo-200 active:scale-95 font-bold"
                >
                    <Plus className="w-5 h-5" />
                    <span>Nuevo Apunte</span>
                </button>
            </header>

            {/* Listado de Tarjetas */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {documentos.map(docu => (
                    <div 
                        key={docu.id}
                        onClick={() => seleccionarDocumento(docu.id)}
                        className={`group relative p-5 rounded-2xl border-2 transition-all cursor-pointer hover:shadow-xl ${idDocActivo === docu.id ? 'border-indigo-500 bg-white shadow-lg ring-2 ring-indigo-50' : 'border-transparent bg-white shadow-sm hover:border-indigo-200'}`}
                    >
                        <div className="flex items-start justify-between mb-2">
                            <div className={`p-2.5 rounded-xl ${idDocActivo === docu.id ? 'bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-600'}`}>
                                <FileText className="w-5 h-5" />
                            </div>
                            <button 
                                onClick={(e) => manejarBorrado(docu.id, e)}
                                className="p-2 hover:bg-red-50 hover:text-red-500 text-gray-400 rounded-lg transition-all"
                                title="Borrar este apunte"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                        <h4 className="font-bold text-gray-800 truncate mb-1">{docu.name}</h4>
                        <p className="text-xs text-gray-400 font-medium">{docu.content?.length || 0} caracteres</p>
                        
                        {idDocActivo === docu.id && (
                            <div className="absolute -top-3 -right-3 flex items-center justify-center bg-indigo-600 text-white rounded-full p-1.5 shadow-md border-2 border-white">
                                <Check className="w-4 h-4 text-white" strokeWidth={3} />
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {/* Editor de Documento Seleccionado */}
            {idDocActivo ? (
                <div
                    className={`relative bg-white rounded-3xl shadow-2xl border-2 transition-all h-[55vh] flex flex-col ${estaArrastrando ? 'border-indigo-500 ring-4 ring-indigo-50 bg-indigo-50/10' : 'border-gray-100'}`}
                    onDragOver={(e) => { e.preventDefault(); setEstaArrastrando(true); }}
                    onDragLeave={() => setEstaArrastrando(false)}
                    onDrop={manejarSoltar}
                >
                    <div className="border-b border-gray-100 bg-gray-50/50 px-8 py-5 flex items-center justify-between rounded-t-[22px]">
                        <div className="flex items-center gap-4 flex-1">
                            <input 
                                type="text"
                                className="bg-transparent font-black text-xl text-gray-800 outline-none border-b-2 border-transparent focus:border-indigo-600 transition-all w-full max-w-md"
                                value={nombreTemp}
                                onChange={(e) => setNombreTemp(e.target.value)}
                                placeholder="Nombre del documento..."
                            />
                        </div>
                        <div className="flex items-center gap-4">
                            {procesandoArchivo && <span className="text-indigo-600 text-xs font-bold animate-pulse">Cargando archivo...</span>}
                            <button
                                onClick={manejarGuardado}
                                disabled={guardando}
                                className="flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-xl transition-all font-bold shadow-lg active:scale-95 disabled:opacity-50"
                            >
                                {guardando ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                                <span>{guardando ? 'Guardando...' : 'Guardar Cambios'}</span>
                            </button>
                        </div>
                    </div>

                    <div className="relative flex-1">
                        {estaArrastrando && (
                            <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-indigo-600/90 backdrop-blur-md rounded-b-[22px] m-1">
                                <UploadCloud className="w-20 h-20 text-white mb-4 animate-bounce" />
                                <h3 className="text-2xl font-black text-white px-10 text-center">¡Suelta para añadir como una nueva tarjeta!</h3>
                            </div>
                        )}
                        <textarea
                            className="w-full h-full p-10 text-gray-700 text-xl leading-relaxed focus:outline-none resize-none bg-transparent font-medium"
                            placeholder="Empieza a escribir tus apuntes aquí..."
                            value={contenidoTemp}
                            onChange={(e) => setContenidoTemp(e.target.value)}
                        ></textarea>
                    </div>
                </div>
            ) : documentos.length > 0 ? (
                <div className="text-center py-20 bg-gray-50 rounded-[32px] border-2 border-dashed border-gray-200">
                    <p className="text-xl text-gray-400 font-bold">Selecciona una tarjeta para empezar a trabajar o arrastra archivos nuevos.</p>
                </div>
            ) : (
                <div 
                    className={`text-center py-24 bg-gray-50 rounded-[32px] border-4 border-dashed transition-all ${estaArrastrando ? 'border-indigo-600 bg-indigo-50 shadow-inner' : 'border-gray-200'}`}
                    onDragOver={(e) => { e.preventDefault(); setEstaArrastrando(true); }}
                    onDragLeave={() => setEstaArrastrando(false)}
                    onDrop={manejarSoltar}
                >
                    <div className="bg-indigo-100 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6">
                        <UploadCloud className="w-12 h-12 text-indigo-600" />
                    </div>
                    <h3 className="text-2xl font-black text-gray-800 mb-2">Tu biblioteca está vacía</h3>
                    <p className="text-gray-500 mb-8 max-w-xs mx-auto">Sube tus apuntes en PDF o empieza a escribir hoy mismo tu nuevo éxito académico.</p>
                    <button
                        onClick={crearNuevoDocumento}
                        className="bg-indigo-600 text-white px-10 py-4 rounded-2xl font-black text-lg hover:bg-indigo-700 transition-all shadow-2xl active:scale-95"
                    >
                        Crear Primer Apunte
                    </button>
                    {estaArrastrando && <p className="mt-6 text-indigo-600 font-black animate-pulse">¡Suelta el archivo aquí mismo!</p>}
                </div>
            )}
        </div>
    );
};

export default Dashboard;
