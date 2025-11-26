# Roadmap: Integración Frontend (React Native + Expo)

Este documento detalla los pasos para integrar el backend `reminder-backend` con una aplicación móvil utilizando React Native y Expo.

## 1. Configuración del Proyecto

- [ ] **Inicializar Expo**: Crear proyecto con `npx create-expo-app@latest -t default`.
- [ ] **Configurar TypeScript**: Asegurar `tsconfig.json` estricto.
- [ ] **Instalar Dependencias Base**:
    -   `@react-navigation/native` & `@react-navigation/native-stack`: Navegación.
    -   `expo-secure-store`: Para guardar el JWT de forma segura.
    -   `@tanstack/react-query`: Gestión de estado asíncrono y caché de API.
    -   `zod`: Validación de esquemas (compartir DTOs si es posible).
    -   `date-fns`: Manejo de fechas.
- [ ] **UI Framework** (Opcional pero recomendado):
    -   NativeWind (Tailwind para RN) o Tamagui/Gluestack UI.

## 2. Capa de Red (API Client)

- [ ] **Configurar Cliente HTTP**:
    -   Crear una instancia de `fetch` o `axios` configurada con la `BASE_URL` del worker.
    -   Implementar interceptores para inyectar el token `Authorization: Bearer <token>` automáticamente.
    -   Manejar errores 401 (Token expirado) redirigiendo al Login.
- [ ] **Tipado de API**:
    -   Opción A: Usar `hono/client` para inferir tipos directamente del backend (requiere monorepo o publicar tipos).
    -   Opción B: Copiar los tipos DTO (`src/dto.ts`) al frontend y tipar las respuestas manualmente.

## 3. Autenticación

- [ ] **Auth Context**: Crear un `AuthProvider` que:
    -   Cargue el token de `SecureStore` al inicio.
    -   Exponga métodos `login(email, password)`, `register(...)`, `logout()`.
    -   Mantenga el estado `user` y `isLoading`.
- [ ] **Pantallas de Auth**:
    -   `LoginScreen`: Formulario de email/password.
    -   `RegisterScreen`: Formulario de registro (Email, Password, Nombre).
- [ ] **Navegación Condicional**:
    -   Si `!user`: Mostrar Stack de Auth.
    -   Si `user`: Mostrar Stack Principal (App).

### Endpoints de Auth

#### `POST /auth/register`
**Body**: `{ email, password, name? }`
**Response**:
```json
{
  "token": "jwt_string",
  "userId": "uuid",
  "familyId": "uuid"
}
```

#### `POST /auth/login`
**Body**: `{ email, password }`
**Response**:
```json
{
  "token": "jwt_string",
  "userId": "uuid"
}
```

#### `GET /me`
**Headers**: `Authorization: Bearer <token>`
**Response**:
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "User Name",
  "createdAt": "iso_date",
  "passwordHash": "..."
}
```

## 4. Gestión de Familias y Perfiles

- [ ] **Pantalla Home (Lista de Familias)**:
    -   `GET /families`: Listar familias del usuario.
    -   Botón para crear nueva familia (`POST /families`).
- [ ] **Detalle de Familia**:
    -   Mostrar código de invitación (si es admin).
    -   Listar miembros.
- [ ] **Perfiles**:
    -   Dentro de una familia, listar perfiles (`GET /families/:id/profiles`).
    -   Crear perfil (`POST /profiles`).

### Endpoints de Familias

#### `GET /families`
**Response**:
```json
[
  {
    "id": "uuid",
    "name": "Family Name",
    "role": "OWNER" | "ADMIN" | "MEMBER",
    "joinedAt": "iso_date"
  }
]
```

#### `POST /families`
**Body**: `{ name }`
**Response**:
```json
{
  "id": "uuid"
}
```

#### `POST /families/:familyId/invite`
**Body**: `{ email }`
**Response**:
```json
{
  "code": "ABC12345",
  "expiresAt": "iso_date"
}
```

#### `POST /families/join`
**Body**: `{ code }`
**Response**:
```json
{
  "familyId": "uuid"
}
```

### Endpoints de Perfiles

#### `POST /profiles`
**Body**: `{ familyId, name, relation? }`
**Response**:
```json
{
  "id": "uuid"
}
```

#### `GET /families/:familyId/profiles`
**Response**:
```json
[
  {
    "id": "uuid",
    "familyId": "uuid",
    "name": "Profile Name",
    "relation": "Relation",
    "createdAt": "iso_date"
  }
]
```

## 5. Gestión de Documentos

- [ ] **Lista de Documentos**:
    -   Al seleccionar un perfil, mostrar sus documentos (`GET /profiles/:id/documents`).
    -   Indicar visualmente documentos próximos a vencer (colores/alertas).
- [ ] **Crear/Editar Documento**:
    -   Formulario con: Título, Tipo, Número, Fechas (Emisión/Vencimiento).
    -   **Importante**: Usar un DatePicker nativo (`@react-native-community/datetimepicker`) y enviar fechas en ISO string.
    -   Configurar alertas (`daysBeforeNotify`, `notifyHourLocal`).

### Endpoints de Documentos

#### `GET /profiles/:profileId/documents`
**Response**:
```json
[
  {
    "id": "uuid",
    "profileId": "uuid",
    "title": "Document Title",
    "docType": "Type",
    "number": "12345",
    "issueDate": "iso_date",
    "expirationDate": "iso_date",
    "daysBeforeNotify": 30,
    "notifyHourLocal": 12,
    "notifyTimezone": "UTC",
    "createdAt": "iso_date",
    "updatedAt": "iso_date",
    "lastNotifiedAt": null
  }
]
```

#### `POST /documents`
**Body**: `{ profileId, title, docType?, number?, issueDate?, expirationDate, daysBeforeNotify?, notifyHourLocal?, notifyTimezone? }`
**Response**:
```json
{
  "id": "uuid"
}
```

#### `PATCH /documents/:id`
**Body**: `{ title?, ... }` (Partial updates)
**Response**:
```json
{
  "id": "uuid"
}
```

#### `DELETE /documents/:id`
**Response**:
```json
{
  "id": "uuid"
}
```

## 6. Notificaciones Push (FCM)

- [ ] **Configuración Expo**:
    -   Instalar `expo-notifications` y `expo-device`.
    -   Configurar `app.json` con el `googleServicesFile` (si se usa build nativo) o credenciales de FCM.
- [ ] **Obtener Token**:
    -   Solicitar permisos al usuario.
    -   Obtener el `ExpoPushToken` o `DevicePushToken` (FCM directo). *Nota: El backend espera un token FCM directo.*
- [ ] **Registrar Token en Backend**:
    -   Llamar a `POST /push-subscriptions` al iniciar la app (o al loguearse).
    -   Enviar `fcmToken`, `platform` (ios/android), y `deviceName`.

### Endpoints de Push

#### `POST /push-subscriptions`
**Body**: `{ fcmToken, platform, deviceName? }`
**Response**:
```json
{
  "id": "uuid",
  "created": true // or "updated": true
}
```

## 7. Flujo de Invitaciones

- [ ] **Unirse a Familia**:
    -   Pantalla para ingresar código de invitación.
    -   Llamar a `POST /families/join`.

## 8. Polish & Deploy

- [ ] **Manejo de Errores**: Toasts/Alertas amigables para errores de API.
- [ ] **Offline Support**: React Query `persistQueryClient` (opcional).
- [ ] **Build**: Configurar EAS Build para generar APK/IPA.
