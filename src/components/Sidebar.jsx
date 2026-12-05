import React from 'react';
import { NavLink } from 'react-router-dom';
import { BookOpen, CheckSquare, MessageSquare, GraduationCap, LogOut } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const Sidebar = () => {
    const { logout } = useAuth();
    const elementosNavegacion = [
        { path: '/', label: 'Mis Apuntes', icon: BookOpen },
        { path: '/quiz', label: 'Generar Test', icon: CheckSquare },
        { path: '/chat', label: 'Tutor Virtual', icon: MessageSquare },
    ];

    const manejarCerrarSesion = async () => {
        try {
            await logout();
        } catch (error) {
            console.error("Error al cerrar sesión:", error);
        }
    };

    return (
        <aside className="w-64 bg-white border-r border-gray-200 min-h-screen flex flex-col shadow-sm">
            <div className="p-6 flex items-center space-x-3 border-b border-gray-100">
                <GraduationCap className="w-8 h-8 text-blue-600" />
                <h1 className="text-xl font-bold text-gray-800 tracking-tight">Estudio IA</h1>
            </div>

            <nav className="mt-6 flex-1 px-4 space-y-2">
                {elementosNavegacion.map((elemento) => (
                    <NavLink
                        key={elemento.path}
                        to={elemento.path}
                        className={({ isActive }) =>
                            `flex items-center space-x-3 px-4 py-3 rounded-lg transition-all duration-200 group ${isActive
                                ? 'bg-blue-50 text-blue-700 font-medium shadow-sm'
                                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                            }`
                        }
                    >
                        <elemento.icon className="w-5 h-5" />
                        <span>{elemento.label}</span>
                    </NavLink>
                ))}
            </nav>

            <div className="p-4 border-t border-gray-100 space-y-4">
                <button
                    onClick={manejarCerrarSesion}
                    className="flex items-center space-x-3 px-4 py-2 w-full text-red-500 hover:bg-red-50 rounded-lg transition-colors text-sm font-medium"
                >
                    <LogOut className="w-4 h-4" />
                    <span>Cerrar Sesión</span>
                </button>

                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl">
                    <p className="text-xs font-semibold text-blue-800 uppercase mb-1">Estado del sistema</p>
                    <div className="flex items-center space-x-2">
                        <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                        <span className="text-sm text-gray-600">IA Conectada</span>
                    </div>
                </div>
            </div>
        </aside>
    );
};

export default Sidebar;
