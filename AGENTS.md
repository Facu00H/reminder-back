Quiero que diseñes y programes el backend completo de una app MUY simple para recordar vencimientos de documentos personales, usando Cloudflare Workers, Hono y D1.

🎯 Objetivo general
- La app es para uso familiar (muy pocos usuarios y muy poco tráfico).
- Debe ser extremadamente barata/gratis, aprovechando el free tier de Cloudflare Workers + D1.
- El backend expone una API HTTP que luego consumiré desde un frontend (por ejemplo React).

📦 Stack técnico obligatorio
- Runtime: Cloudflare Workers.
- Lenguaje: TypeScript.
- ORM: drizzle
- Framework HTTP: Hono.
- Base de datos: D1 (SQLite en Cloudflare).
- Gestión: Wrangler (wrangler.toml, scripts npm, etc.).

🧱 Funcionalidad principal
La app debe permitir:
1. Crear “perfiles” de personas de la familia:
   - Ej: “Facu”, “Mamá”, “Hermano”.
2. Cargar documentos asociados a un perfil:
   - Campos mínimos:
     - id
     - profile_id
     - title (ej: “DNI Facu”, “Carnet de conducir Mamá”)
     - doc_type (ej: DNI, PASAPORTE, LICENCIA_CONDUCIR, etc. como texto)
     - number (opcional)
     - issue_date (opcional, ISO o date)
     - expiration_date (OBLIGATORIO, ISO o date)
     - days_before_notify (entero, por defecto 30)
     - last_notified_at (timestamp opcional)
     - created_at, updated_at
3. Listar documentos de un perfil ordenados por fecha de vencimiento.
4. (Opcional pero deseable) Actualizar y borrar documentos.
5. No implementar un sistema de auth complejo por ahora:
   - Podés asumir un usuario fijo “user-1” para simplificar.
   - Pero dejar el diseño preparado para que en el futuro se pueda agregar auth real.

📊 Modelo de datos (D1)
Diseñá un esquema SQL para D1 con al menos estas tablas:

- users
  - id TEXT PRIMARY KEY
  - email TEXT NOT NULL
  - name TEXT
  - created_at TEXT (datetime('now') por defecto)

- profiles
  - id TEXT PRIMARY KEY
  - user_id TEXT NOT NULL (FK a users.id)
  - name TEXT NOT NULL
  - relation TEXT (ej: “madre”, “hermano”, “yo”)
  - created_at TEXT

- documents
  - id TEXT PRIMARY KEY
  - profile_id TEXT NOT NULL (FK a profiles.id)
  - title TEXT NOT NULL
  - doc_type TEXT
  - number TEXT
  - issue_date TEXT
  - expiration_date TEXT NOT NULL
  - days_before_notify INTEGER DEFAULT 30
  - last_notified_at TEXT
  - created_at TEXT
  - updated_at TEXT

Usá tipos de texto y fechas en formato ISO/RFC3339 (o datetime('now') en SQLite).

🗂️ Archivos esperados
Quiero que me des TODO lo necesario para tener el backend andando:

1. `package.json`
   - Scripts para:
     - `dev` (wrangler dev)
     - `deploy` (wrangler deploy)
2. `wrangler.toml`
   - Configuración del Worker.
   - Binding de D1:
     - [[d1_databases]]
       binding = "DB"
       database_name = "DOC_REMINDER_DB"
       database_id = "xxxx" (explicar que se completa luego).
   - Configuración de cron (ver punto de CRON).
3. `schema.sql`
   - Con las sentencias CREATE TABLE para users, profiles y documents.
4. Código fuente TypeScript (por ejemplo `src/index.ts`):
   - Definición de tipos de entorno:
     - type Env = { DB: D1Database }
   - Instancia de Hono y rutas HTTP.

🛣️ Endpoints API (con Hono)
Definí y codificá endpoints REST básicos, por ejemplo:

- `POST /profiles`
  - Crea un perfil nuevo (name, relation).
  - Usa un user_id fijo (“user-1”) por ahora.
  - Devuelve `{ id: string }`.

- `GET /profiles`
  - Lista todos los perfiles del usuario “user-1”.

- `POST /documents`
  - Crea un documento asociado a un perfil.
  - Body JSON con: profileId, title, docType, number, issueDate, expirationDate, daysBeforeNotify.
  - Valida que el profileId pertenece al user “user-1”.
  - Devuelve `{ id: string }`.

- `GET /profiles/:profileId/documents`
  - Lista documentos de un perfil, ordenados por expiration_date ascendente.

- (Opcional) `PATCH /documents/:id`
  - Actualiza algunos campos de un documento.

- (Opcional) `DELETE /documents/:id`
  - Marca como borrado o lo elimina.

Usá Hono con `c.req.json()` para leer el body y `c.json()` para responder.
Usá D1 con `c.env.DB.prepare(...).bind(...).run()/first()/all()`.

🧪 Validación y errores
- Usar comprobaciones mínimas:
  - Campos obligatorios.
  - profileId existente.
- Podés usar Zod si lo considerás útil, pero no es obligatorio.
- Responder errores claros (400 para bad request, 404 si no existe, 500 si error interno).

⏰ Cron / Recordatorios
Quiero que también implementes un CRON DIARIO en Cloudflare Workers para detectar documentos próximos a vencer.

1. En `wrangler.toml`:
   - Define un trigger cron, por ejemplo:
     - [triggers]
       crons = ["0 12 * * *"]  # todos los días 12:00 UTC.
2. En el código:
   - Exportá un handler `scheduled(event, env, ctx)` junto con el fetch de Hono.
   - En ese handler:
     - Calcular la fecha actual.
     - Buscar documentos cuya expiration_date esté dentro de `days_before_notify` días desde hoy.
     - Por ahora, NO hace falta enviar mails reales:
       - Solo hacer `console.log` de qué documentos se deberían notificar.
     - Actualizar `last_notified_at` para esos documentos para no repetir la notificación todo el tiempo.
3. Explicá brevemente cómo probar el cron en local con:
   - `wrangler dev --test-scheduled`
   - y cómo ver logs con `wrangler tail`.

🧩 Estilo de código y estructura
- Usar TypeScript con tipos claros.
- Código legible y comentado donde haga falta.
- Mantener todo en un único archivo `src/index.ts` para simplificar (no hace falta dividir en muchos módulos para este MVP, a menos que lo veas muy conveniente).

📌 Resultado esperado
Quiero que me entregues:

- El contenido completo de:
  - `package.json`
  - `wrangler.toml`
  - `schema.sql`
  - `src/index.ts`
- Con comentarios breves donde ayuden a entender qué hace cada parte.
- Explicación muy corta de:
  - Cómo inicializar la base D1 (comando `wrangler d1 execute` con `schema.sql`).
  - Cómo correr en local (`npm run dev`).
  - Cómo desplegar (`npm run deploy`).
  - Cómo probar las rutas básicas con curl/Postman (ejemplos de requests).
