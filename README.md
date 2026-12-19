# TechMeet API — Pre-entrega 7: Tickets, inscripciones y control de cupos

API backend para una **plataforma de meetups de tecnología**: personas organizadoras publican meetups, charlas y workshops, y las personas usuarias se inscriben. Proyecto del curso Programación Backend II (Coderhouse).

## Temática

Meetups de tecnología. Los roles del sistema son:

- **admin**: gestiona usuarios, eventos e inscripciones.
- **organizer**: comunidad o persona que crea y administra sus meetups.
- **user**: asistente que consulta meetups y se inscribe.

## Tecnologías

- Node.js (ESM)
- Express
- MongoDB Atlas + Mongoose
- dotenv
- bcrypt
- jsonwebtoken (JWT)
- Nodemailer (emails de confirmación)
- cookie-parser
- Passport.js (passport-local, passport-jwt)

## Instalación

```bash
git clone <url-de-este-repo>
cd <carpeta-del-repo>
npm install
```

## Variables de entorno

Copiá `.env.example` como `.env` y completá los valores. El archivo `.env` no se sube al repositorio.

| Variable | Descripción |
|---|---|
| `PORT` | Puerto del servidor (por defecto 8080) |
| `NODE_ENV` | `development` o `production` (en producción la cookie se marca `secure`) |
| `MONGO_URL` | Cadena de conexión de MongoDB Atlas |
| `JWT_SECRET` | Clave para firmar los JWT |
| `JWT_EXPIRES_IN` | Duración del token, por ejemplo `1h` |

## Cómo ejecutar

```bash
npm start      # modo normal
npm run dev    # se reinicia solo al guardar cambios
```

El servidor queda en `http://localhost:8080` (o el puerto configurado).

El registro público siempre crea usuarios con rol `user`. Para crear un `organizer` o un `admin` de prueba:

```bash
npm run create-user -- organizer@mail.com 12345678 organizer Nombre Apellido
npm run create-user -- admin@mail.com 12345678 admin Nombre Apellido
```

## Estructura de carpetas

Cada capa tiene una sola responsabilidad: **ruta → controller → service → repository → DAO → modelo**.

```
src/
├── app.js                 # configura Express y monta las rutas
├── server.js              # conecta a MongoDB y levanta el servidor
├── config/                # env.js, db.js, passport.config.js (estrategias)
├── routes/                # health, sessions, events, users
├── controllers/           # reciben la request y responden
├── services/              # lógica de negocio
├── repositories/          # intermediario entre services y DAO
├── dao/                   # acceso a datos con Mongoose
├── models/                # User y Event
├── middlewares/           # auth (401), authorize (403), passport, errores
└── utils/                 # hash.js (bcrypt), jwt.js, validators.js, user.dto.js, httpError.js
└── scripts/create-user.js # crea usuarios organizer/admin
```

## Rutas disponibles

| Método | Ruta | Descripción | Acceso |
|---|---|---|---|
| GET | `/api/health` | Estado del servidor | Pública |
| GET | `/api/events` | Lista eventos con filtros, paginación y orden | Pública |
| GET | `/api/events/:id` | Detalle de un evento | Pública |
| POST | `/api/sessions/register` | Registra un usuario | Pública |
| POST | `/api/sessions/login` | Inicia sesión y setea la cookie `currentUser` | Pública |
| GET | `/api/sessions/current` | Devuelve el usuario logueado | Autenticado |
| POST | `/api/sessions/logout` | Cierra sesión (borra la cookie) | Pública |
| POST | `/api/events` | Crea un evento (el organizer sale del token) | organizer, admin |
| PUT | `/api/events/:id` | Modifica un evento | dueño del evento o admin |
| PATCH | `/api/events/:id/status` | Cambia el estado (publicar, cancelar, finalizar) | dueño del evento o admin |
| GET | `/api/users` | Lista todos los usuarios | admin |
| POST | `/api/events/:eid/tickets` | Inscribirse a un evento | autenticado |
| GET | `/api/tickets/my-tickets` | Mis tickets (con datos del evento) | autenticado |
| GET | `/api/events/:eid/tickets` | Inscriptos de un evento | organizer (dueño) o admin |
| PATCH | `/api/tickets/:tid/cancel` | Cancelar un ticket | dueño del ticket o admin |

## Ejemplos de request y response

**GET /api/health** → `200`
```json
{ "status": "ok", "message": "Servidor activo", "timestamp": "2026-12-11T16:00:00.000Z" }
```

**GET /api/events** → `200`
```json
{ "status": "success", "payload": [] }
```

**POST /api/sessions/register**

Campos que espera el body: `first_name`, `last_name`, `email` (formato válido) y `password` (mínimo 8 caracteres). El campo `role` se ignora: todos los registros públicos son `user`.

```json
{ "first_name": "Ana", "last_name": "Paz", "email": "  ANA@Mail.com ", "password": "12345678" }
```
`201` (email normalizado, sin password):
```json
{ "status": "success", "message": "Usuario registrado",
  "payload": { "id": "6b1c...", "first_name": "Ana", "last_name": "Paz", "email": "ana@mail.com", "role": "user" } }
```
`400` campos faltantes o email inválido:
```json
{ "status": "error", "message": "El email no tiene un formato válido" }
```
`409` email ya registrado:
```json
{ "status": "error", "message": "El email ya está registrado" }
```
La contraseña se guarda hasheada con bcrypt (`utils/hash.js`) y nunca se devuelve.

**POST /api/sessions/login**
```json
{ "email": "ana@mail.com", "password": "12345678" }
```
`200` + cookie `currentUser` (httpOnly, sameSite lax, 1 hora, secure solo en producción):
```json
{ "status": "success", "message": "Login exitoso", "payload": { "id": "6b1c...", "first_name": "Ana", "last_name": "Paz", "email": "ana@mail.com", "role": "user" } }
```
`401` (mismo mensaje si falla el email o la contraseña):
```json
{ "status": "error", "message": "Credenciales inválidas" }
```

**GET /api/sessions/current** (con la cookie) → `200`
```json
{ "status": "success", "payload": { "id": "6b1c...", "email": "ana@mail.com", "role": "user" } }
```
Sin cookie, o con token manipulado o vencido → `401`
```json
{ "status": "error", "message": "No autenticado: iniciá sesión" }
```

**POST /api/sessions/logout** → `200`
```json
{ "status": "success", "message": "Sesión cerrada" }
```
El JWT lleva solo `{ id, email, role }` y se firma con `JWT_SECRET`.

**POST /api/events** (con cookie de organizer o admin)
```json
{ "title": "Meetup Node.js", "description": "Charlas y networking", "category": "meetup", "date": "2027-02-10T19:00:00Z", "location": "Online", "capacity": 30, "price": 0, "status": "published" }
```
`201`:
```json
{ "status": "success", "message": "Evento creado", "payload": { "_id": "6b1c...", "title": "Meetup Node.js", "category": "meetup", "status": "published", "organizer": "6b1c...", "capacity": 30, "price": 0 } }
```
Con rol `user` → `403`:
```json
{ "status": "error", "message": "No tenés permisos para realizar esta acción" }
```
Sin cookie → `401`:
```json
{ "status": "error", "message": "No autenticado: iniciá sesión" }
```
Organizer modificando un evento de otra persona → `403`:
```json
{ "status": "error", "message": "Solo podés modificar tus propios eventos" }
```

## Estrategias de Passport

Todas las estrategias están en `src/config/passport.config.js`. `app.js` solo inicializa Passport.

| Estrategia | Tipo | Qué hace |
|---|---|---|
| `register` | passport-local | Valida los datos, normaliza el email, rechaza duplicados, hashea con bcrypt y crea el usuario con rol `user` |
| `login` | passport-local | Busca el usuario por email y compara la contraseña con bcrypt. Si falla responde "Credenciales inválidas" |
| `current` | passport-jwt | Lee el JWT de la cookie `currentUser`, lo verifica y deja `{ id, email, role }` en `req.user` |

El JWT y la cookie los genera el **controller** de login, no la estrategia. El logout no pasa por Passport.

**Preparado para providers externos:** para sumar Google o GitHub se agrega una función con la nueva estrategia en `passport.config.js` y se registra en `initializePassport()`, sin tocar `app.js`.

## Eventos

### Modelo Event

| Campo | Tipo | Reglas |
|---|---|---|
| `title` | String | Obligatorio |
| `description` | String | Obligatorio |
| `category` | String | Obligatorio (se guarda en minúsculas, ej. `workshop`, `charla`, `meetup`) |
| `date` | Date | Obligatoria, no puede ser pasada |
| `location` | String | Obligatorio |
| `capacity` | Number | Entero mayor a 0 |
| `price` | Number | Mayor o igual a 0 (por defecto 0) |
| `status` | String | `draft`, `published`, `cancelled` o `finished` (por defecto `draft`) |
| `organizer` | ObjectId → User | Se asigna desde `req.user`, nunca desde el body |

### Filtros de `GET /api/events`

| Query param | Ejemplo | Descripción |
|---|---|---|
| `status` | `published` | Por defecto se listan solo los `published` |
| `category` | `workshop` | Categoría exacta |
| `location` | `cordoba` | Búsqueda parcial, sin distinguir mayúsculas |
| `dateFrom` / `dateTo` | `2027-01-01` | Rango de fechas (inclusive) |
| `page` / `limit` | `2` / `5` | Paginación (limit por defecto 10, máximo 50) |
| `sort` | `date`, `-date`, `price`, `-price` | Orden; con `-` es descendente |

Ejemplo: `GET /api/events?status=published&category=workshop&page=2&limit=5`

```json
{ "status": "success", "data": [ { "_id": "...", "title": "Workshop Node", "category": "workshop", "status": "published" } ],
  "page": 2, "limit": 5, "total": 6, "totalPages": 2 }
```

### Reglas de negocio (en `services/events.service.js`)

- No se puede crear un evento con fecha pasada.
- `capacity` debe ser mayor a 0 y `price` mayor o igual a 0.
- Un evento nuevo solo puede crearse como `draft` o `published`.
- Un organizer solo modifica sus propios eventos; un admin modifica cualquiera (403 si no).
- Los eventos `cancelled` o `finished` no pueden modificarse ni cambiar de estado.
- No se puede publicar un evento con fecha pasada.
- Transiciones permitidas: `draft → published | cancelled`, `published → draft | cancelled | finished`.
- Cancelar es pasar el estado a `cancelled`: los eventos nunca se eliminan físicamente.

### Cambiar estado

`PATCH /api/events/:id/status`
```json
{ "status": "cancelled" }
```
Evento ya cancelado → `400`:
```json
{ "status": "error", "message": "No se puede cambiar el estado de un evento cancelled" }
```
Evento inexistente → `404`:
```json
{ "status": "error", "message": "Evento no encontrado" }
```

## Tickets e inscripciones

### Modelo Ticket

| Campo | Tipo | Detalle |
|---|---|---|
| `user` | ObjectId → User | Quién se inscribe (referencia, no objeto embebido) |
| `event` | ObjectId → Event | A qué evento (referencia) |
| `status` | String | `confirmed`, `pending` o `cancelled` |
| `quantity` | Number | Cantidad de lugares (entero mayor a 0) |
| `reservationCode` | String | Código único, por ejemplo `TM-3F9A1C2B` |
| `createdAt` | Date | Fecha de inscripción (automática) |
| `cancelledAt` | Date | Fecha de cancelación (`null` si está activo) |

### Flujo de inscripción

`POST /api/events/:eid/tickets` con `{ "quantity": 2 }` (si no se manda, vale 1). Validaciones, en este orden, dentro de `services/tickets.service.js`:

1. El evento existe → si no, **404**.
2. No está cancelado ni finalizado (ni con fecha pasada) → si no, **400**.
3. Está `published` → si no, **400**.
4. `quantity` es un entero mayor a 0 → si no, **400**.
5. El usuario no tiene ya una inscripción activa en ese evento → si no, **409**.
6. Hay cupo suficiente → si no, **409** con mensaje claro ("quedan 1 lugar(es) y pediste 2").

Si todo está bien se crea el ticket `confirmed` y se envía el email de confirmación.

### Regla de cupos

```
cupos disponibles = capacity del evento − suma de quantity de los tickets NO cancelados
```

Los tickets `cancelled` no ocupan lugar, así que al cancelar el cupo se libera automáticamente.

### Cancelación

`PATCH /api/tickets/:tid/cancel`: el dueño del ticket o un admin. Cambia `status` a `cancelled` y guarda `cancelledAt`. El ticket nunca se borra. Si es ajeno responde **403** y si ya estaba cancelado, **400**.

### Mis tickets

`GET /api/tickets/my-tickets` devuelve solo los tickets del usuario logueado, con `populate` del evento (`title`, `date`, `location`, `status`).

### Email de confirmación (Nodemailer)

Las credenciales salen de variables de entorno, nunca del código:

| Variable | Ejemplo |
|---|---|
| `MAIL_HOST` | `smtp.gmail.com` |
| `MAIL_PORT` | `587` |
| `MAIL_USER` | tu cuenta de email |
| `MAIL_PASS` | contraseña de aplicación (en Gmail: Cuenta → Seguridad → Contraseñas de aplicación) |
| `MAIL_FROM` | `"TechMeet <tu_cuenta@gmail.com>"` |

Si faltan estas variables, la inscripción igual se crea y en la consola aparece un aviso de que no se envió el email. La respuesta incluye `emailSent: true/false`.

## Roles y matriz de permisos

| Acción | user | organizer | admin |
|---|:-:|:-:|:-:|
| Consultar eventos publicados | ✅ | ✅ | ✅ |
| Crear eventos | ❌ | ✅ | ✅ |
| Modificar/cambiar estado de eventos propios | ❌ | ✅ | ✅ |
| Modificar cualquier evento | ❌ | ❌ | ✅ |
| Ver todos los usuarios | ❌ | ❌ | ✅ |
| Inscribirse a eventos / ver y cancelar sus tickets | ✅ | ✅ | ✅ |
| Ver inscriptos de sus eventos | ❌ | ✅ | ✅ |
| Ver inscriptos de cualquier evento | ❌ | ❌ | ✅ |

### Middlewares

- `auth` (`middlewares/auth.middleware.js`): usa la estrategia `current`. Si no hay sesión válida responde **401**.
- `authorize(...roles)` (`middlewares/authorize.middleware.js`): recibe los roles permitidos y los compara con `req.user.role`. Si no coincide responde **403**.

Se usan juntos en las rutas, por ejemplo: `router.post('/', auth, authorize('organizer', 'admin'), createEvent)`.

La validación de propiedad (un organizer solo modifica sus eventos, un admin cualquiera) está en `services/events.service.js`.

### Diferencia entre 401 y 403

- **401 Unauthorized**: no hay sesión. Falta la cookie o el token es inválido o está vencido. La solución es iniciar sesión.
- **403 Forbidden**: hay sesión, pero el rol no tiene permiso para esa acción. Iniciar sesión de nuevo no lo cambia.

## Casos probados

- `GET /api/health` responde 200
- Registro exitoso (201, sin password)
- Campos faltantes (400)
- Email con formato inválido (400)
- Email ya registrado (409)
- La contraseña queda hasheada en la base
- Registro → login → /current (200) → logout → /current (401)
- Login con email inexistente (401) y con contraseña incorrecta (401), mismo mensaje
- /current sin cookie y con token manipulado (401)
- `POST /api/events` con user → 403, con organizer → 201, sin cookie → 401
- `GET /api/users` con organizer → 403, con admin → 200
- Organizer modificando evento ajeno → 403; admin modificando cualquiera → 200
- Crear evento con fecha pasada, `capacity: 0` o `price` negativo → 400
- Cambiar estado de un evento cancelado → 400
- Listar con `?status=published&category=workshop&page=2&limit=5`
- Consultar evento inexistente → 404
- Inscripción exitosa → 201 y email de confirmación
- Inscripción sin sesión → 401; a evento inexistente → 404; a evento cancelado o no publicado → 400
- Sin cupo suficiente → 409 con mensaje claro; inscripción duplicada activa → 409
- Cancelación propia → el cupo se libera y otra persona puede inscribirse
- Cancelar ticket ajeno como user → 403
- `GET /api/events/:eid/tickets` como user → 403; como organizer de otro evento → 403
