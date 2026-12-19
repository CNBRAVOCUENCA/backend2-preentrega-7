import mongoose from 'mongoose';
import { eventRepository } from '../repositories/event.repository.js';
import { HttpError } from '../utils/httpError.js';
import { ROLES } from '../models/user.model.js';
import { EVENT_STATUS } from '../models/event.model.js';

// Campos que el cliente puede enviar. organizer y status no se toman del body en create/update.
const EDITABLE_FIELDS = ['title', 'description', 'category', 'date', 'location', 'capacity', 'price'];
const REQUIRED_TEXT_FIELDS = ['title', 'description', 'category', 'location'];
const SORTABLE_FIELDS = ['date', 'price', 'capacity', 'title', 'createdAt'];
const MAX_LIMIT = 50;

const pickEditable = (body = {}) =>
  Object.fromEntries(Object.entries(body).filter(([key]) => EDITABLE_FIELDS.includes(key)));

const isBlank = (value) => value === undefined || value === null || String(value).trim() === '';

// ---------- Validaciones de negocio ----------

const validateDate = (date) => {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) throw new HttpError(400, 'La fecha no es válida');
  if (parsed.getTime() <= Date.now()) throw new HttpError(400, 'La fecha del evento no puede ser pasada');
  return parsed;
};

const validateCapacity = (capacity) => {
  const n = Number(capacity);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, 'capacity debe ser un entero mayor a 0');
  return n;
};

const validatePrice = (price) => {
  const n = Number(price);
  if (Number.isNaN(n) || n < 0) throw new HttpError(400, 'price debe ser un número mayor o igual a 0');
  return n;
};

const validateFields = (data, { partial }) => {
  for (const field of REQUIRED_TEXT_FIELDS) {
    const present = Object.hasOwn(data, field);
    if ((!partial || present) && isBlank(data[field])) {
      throw new HttpError(400, `El campo ${field} es obligatorio`);
    }
  }
  if (!partial && isBlank(data.date)) throw new HttpError(400, 'El campo date es obligatorio');
  if (!partial && isBlank(data.capacity)) throw new HttpError(400, 'El campo capacity es obligatorio');

  const clean = { ...data };
  if (Object.hasOwn(data, 'date')) clean.date = validateDate(data.date);
  if (Object.hasOwn(data, 'capacity')) clean.capacity = validateCapacity(data.capacity);
  if (Object.hasOwn(data, 'price')) clean.price = validatePrice(data.price);
  else if (!partial) clean.price = 0;
  return clean;
};

const getEventOr404 = async (eventId) => {
  if (!mongoose.isValidObjectId(eventId)) throw new HttpError(404, 'Evento no encontrado');
  const event = await eventRepository.getById(eventId);
  if (!event) throw new HttpError(404, 'Evento no encontrado');
  return event;
};

// Un organizer solo puede tocar sus propios eventos; un admin puede tocar cualquiera.
const assertCanManage = (event, user) => {
  const isOwner = String(event.organizer) === String(user.id);
  if (user.role !== ROLES.ADMIN && !isOwner) {
    throw new HttpError(403, 'Solo podés modificar tus propios eventos');
  }
};

// ---------- Casos de uso ----------

export const createEvent = async (body, user) => {
  const data = validateFields(pickEditable(body), { partial: false });
  // Se puede crear como borrador (default) o directamente publicado.
  const status = body?.status ?? EVENT_STATUS.DRAFT;
  if (![EVENT_STATUS.DRAFT, EVENT_STATUS.PUBLISHED].includes(status)) {
    throw new HttpError(400, 'Un evento nuevo solo puede crearse como draft o published');
  }
  // El organizer sale siempre del usuario autenticado, nunca del body.
  return eventRepository.create({ ...data, status, organizer: user.id });
};

export const listEvents = async (query = {}) => {
  const filter = {};

  // Por defecto el listado público muestra solo eventos publicados.
  const status = query.status ?? EVENT_STATUS.PUBLISHED;
  if (!Object.values(EVENT_STATUS).includes(status)) throw new HttpError(400, 'Estado inválido');
  filter.status = status;

  if (query.category) filter.category = String(query.category).toLowerCase();
  if (query.location) filter.location = { $regex: String(query.location), $options: 'i' };

  if (query.dateFrom || query.dateTo) {
    filter.date = {};
    if (query.dateFrom) {
      const from = new Date(query.dateFrom);
      if (Number.isNaN(from.getTime())) throw new HttpError(400, 'dateFrom no es una fecha válida');
      filter.date.$gte = from;
    }
    if (query.dateTo) {
      const to = new Date(query.dateTo);
      if (Number.isNaN(to.getTime())) throw new HttpError(400, 'dateTo no es una fecha válida');
      filter.date.$lte = to;
    }
  }

  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), MAX_LIMIT);

  // sort=date (ascendente) o sort=-date (descendente)
  const sortParam = String(query.sort ?? 'date');
  const direction = sortParam.startsWith('-') ? -1 : 1;
  const sortField = sortParam.replace(/^-/, '');
  if (!SORTABLE_FIELDS.includes(sortField)) {
    throw new HttpError(400, `sort solo acepta: ${SORTABLE_FIELDS.join(', ')}`);
  }

  const { docs, total } = await eventRepository.list(filter, { page, limit, sort: { [sortField]: direction } });
  return { data: docs, page, limit, total, totalPages: Math.ceil(total / limit) };
};

export const getEvent = (eventId) => getEventOr404(eventId);

export const updateEvent = async (eventId, body, user) => {
  const event = await getEventOr404(eventId);
  assertCanManage(event, user);
  if (event.status === EVENT_STATUS.CANCELLED) {
    throw new HttpError(400, 'Un evento cancelado no puede modificarse');
  }
  if (event.status === EVENT_STATUS.FINISHED) {
    throw new HttpError(400, 'Un evento finalizado no puede modificarse');
  }
  const data = validateFields(pickEditable(body), { partial: true });
  if (Object.keys(data).length === 0) throw new HttpError(400, 'No se enviaron campos para actualizar');
  return eventRepository.update(eventId, data);
};

// Transiciones de estado permitidas. Cancelar = pasar a cancelled (nunca se borra el evento).
const ALLOWED_TRANSITIONS = {
  [EVENT_STATUS.DRAFT]: [EVENT_STATUS.PUBLISHED, EVENT_STATUS.CANCELLED],
  [EVENT_STATUS.PUBLISHED]: [EVENT_STATUS.DRAFT, EVENT_STATUS.CANCELLED, EVENT_STATUS.FINISHED],
  [EVENT_STATUS.CANCELLED]: [],
  [EVENT_STATUS.FINISHED]: [],
};

export const changeEventStatus = async (eventId, newStatus, user) => {
  if (!Object.values(EVENT_STATUS).includes(newStatus)) {
    throw new HttpError(400, `status debe ser uno de: ${Object.values(EVENT_STATUS).join(', ')}`);
  }
  const event = await getEventOr404(eventId);
  assertCanManage(event, user);

  if (event.status === EVENT_STATUS.CANCELLED || event.status === EVENT_STATUS.FINISHED) {
    throw new HttpError(400, `No se puede cambiar el estado de un evento ${event.status}`);
  }
  if (event.status === newStatus) throw new HttpError(400, `El evento ya está en estado ${newStatus}`);
  if (!ALLOWED_TRANSITIONS[event.status].includes(newStatus)) {
    throw new HttpError(400, `No se puede pasar de ${event.status} a ${newStatus}`);
  }
  if (newStatus === EVENT_STATUS.PUBLISHED && new Date(event.date).getTime() <= Date.now()) {
    throw new HttpError(400, 'No se puede publicar un evento con fecha pasada');
  }
  return eventRepository.update(eventId, { status: newStatus });
};
