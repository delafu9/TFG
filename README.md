# Estudio IA - Plataforma de Aprendizaje Inteligente

Este proyecto es una plataforma de apoyo al estudio diseñada como Trabajo de Fin de Grado (TFG). Utiliza Inteligencia Artificial para ayudar a los estudiantes a organizar sus apuntes, generar cuestionarios de autoevaluación y resolver dudas mediante un tutor virtual.

## 🚀 Características Principales

- **Gestión de Apuntes**: Editor enriquecido para guardar y organizar contenido de estudio.
- **Importación de Documentos**: Soporte para arrastrar y soltar archivos PDF, TXT y MD.
- **Generación de Tests por IA**: Creación automática de cuestionarios tipo test basados en el contenido de tus apuntes mediante Gemini AI.
- **Tutor Virtual**: Un chat inteligente que responde dudas basándose específicamente en tus notas.
- **Autenticación Segura**: Inicio de sesión integrado con Google mediante Firebase.

## 🛠️ Tecnologías Utilizadas

- **Frontend**: React 19, Vite, Tailwind CSS.
- **Backend / Base de Datos**: Firebase (Firestore, Authentication).
- **Inteligencia Artificial**: Google Generative AI (Gemini 2.5 Flash).
- **Iconografía**: Lucide React.
- **Procesamiento de PDF**: PDF.js.

## 📦 Instalación y Configuración

1. **Clonar el repositorio**:
   ```bash
   git clone <url-del-repositorio>
   cd TFG
   ```

2. **Instalar dependencias**:
   ```bash
   npm install
   ```

3. **Configurar variables de entorno**:
   Copia `.env.local.example` a `.env.local` en la raíz del proyecto y añade tus credenciales:
   ```env
   VITE_FIREBASE_API_KEY=tu_clave
   VITE_FIREBASE_AUTH_DOMAIN=tu_dominio.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=tu_proyecto_id
   VITE_FIREBASE_STORAGE_BUCKET=tu_bucket.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=tu_sender_id
   VITE_FIREBASE_APP_ID=tu_app_id
   GEMINI_API_KEY=tu_clave_api_gemini
   ```
   > `GEMINI_API_KEY` no lleva prefijo `VITE_` para que nunca se incruste en el bundle del navegador. En desarrollo se usa desde el proxy de servidor en Vite (`server/devGeminiMiddleware.js`), y en producción desde Vercel Serverless Functions (`api/gemini.js`) o Firebase Cloud Functions (`functions/index.js`).

4. **Ejecutar en desarrollo**:
   ```bash
   npm run dev
   ```

## 📂 Estructura del Proyecto

- `src/components`: Componentes reutilizables (Sidebar, Layout).
- `src/pages`: Páginas principales (Dashboard, Chat, Quiz, Login).
- `src/services`: Cliente HTTP autenticado hacia el endpoint seguro de IA (`/api/gemini`).
- `src/firebase`: Configuración de la base de datos y autenticación.
- `src/contexts`: Gestión del estado global (Autenticación).
- `api`: Serverless Function de Vercel (`/api/gemini`) para ejecutar Gemini de forma segura en producción.
- `functions`: Firebase Cloud Function (`geminiApi`) y lógica central de Gemini protegida en servidor.
- `server`: Handler HTTP compartido y middleware de desarrollo en Vite con verificación de token Firebase.

## 📝 Notas del Proyecto

Este proyecto ha sido desarrollado con un enfoque en la **Integridad Estructural** y **Separación de Responsabilidades**, siguiendo estándares de código limpio y comentarios íntegramente en español.
