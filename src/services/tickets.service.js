import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ticketRepository } from '../repositories/ticket.repository.js';
import { eventRepository } from '../repositories/event.repository.js';
import { TICKET_STATUS } from '../models/ticket.model.js';
import { EVENT_STATUS } from '../models/event.model.js';
import { ROLES } from '../models/user.model.js';
import { HttpError } from '../utils/httpError.js';
import { sendTicketConfirmation } from './notifications.service.js';

const generateReservationCode = () => `TM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

const getEventOr404 = async (eventId) => {
  if (!mongoose.isValidObjectId(eventId)) throw new HttpError(404, 'Evento no encontrado');
  const event = await eventRepository.getById(eventId);
  if (!event) throw new HttpError(404, 'Evento no encontrado');
  return event;
};

// Inscripción: todas las validaciones de negocio viven acá, no en el controller.
export const enroll = async (eventId, user, body = {}) => {
  const event = await getEventOr404(eventId);

  if (event.status === EVENT_STATUS.CANCELLED) throw new HttpError(400, 'El evento está cancelado');
  if (event.status === EVENT_STATUS.FINISHED || new Date(event.date).getTime() <= Date.now()) {
    throw new HttpError(400, 'El evento ya finalizó');
  }
  if (event.status !== EVENT_STATUS.PUBLISHED) throw new HttpError(400, 'El evento no está publicado');

  const quantity = body.quantity === undefined ? 1 : Number(body.quantity);
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new HttpError(400, 'quantity debe ser un número entero mayor a 0');
  }

  // Regla del proyecto: una inscripción activa por usuario y evento.
  const existing = await ticketRepository.getActiveByUserAndEvent(user.id, eventId);
  if (existing) throw new HttpError(409, 'Ya tenés una inscripción activa para este evento');

  const reserved = await ticketRepository.countReservedSeats(eventId);
  const available = event.capacity - reserved;
  if (quantity > available) {
    throw new HttpError(409, `No hay cupo suficiente: quedan ${Math.max(available, 0)} lugar(es) y pediste ${quantity}`);
  }

  const ticket = await ticketRepository.create({
    user: user.id,
    event: eventId,
    quantity,
    status: TICKET_STATUS.CONFIRMED,
    reservationCode: generateReservationCode(),
  });

  const mail = await sendTicketConfirmation({ email: user.email, ticket, event });
  return { ticket, emailSent: mail.sent, availableSeats: available - quantity };
};

export const listMyTickets = (user) => ticketRepository.getByUser(user.id);

// Organizer: solo tickets de sus propios eventos. Admin: cualquiera.
export const listEventTickets = async (eventId, user) => {
  const event = await getEventOr404(eventId);
  const isOwner = String(event.organizer) === String(user.id);
  if (user.role !== ROLES.ADMIN && !isOwner) {
    throw new HttpError(403, 'Solo podés ver los inscriptos de tus propios eventos');
  }
  const tickets = await ticketRepository.getByEvent(eventId);
  const reserved = tickets.filter((t) => t.status !== TICKET_STATUS.CANCELLED).reduce((acc, t) => acc + t.quantity, 0);
  return { event: { id: event._id, title: event.title, capacity: event.capacity, reserved, available: event.capacity - reserved }, tickets };
};

// Cancelar = cambiar el estado y registrar la fecha. El ticket no se borra y el cupo se libera solo.
export const cancelTicket = async (ticketId, user) => {
  if (!mongoose.isValidObjectId(ticketId)) throw new HttpError(404, 'Ticket no encontrado');
  const ticket = await ticketRepository.getById(ticketId);
  if (!ticket) throw new HttpError(404, 'Ticket no encontrado');

  const isOwner = String(ticket.user) === String(user.id);
  if (user.role !== ROLES.ADMIN && !isOwner) throw new HttpError(403, 'No podés cancelar un ticket que no es tuyo');
  if (ticket.status === TICKET_STATUS.CANCELLED) throw new HttpError(400, 'El ticket ya está cancelado');

  return ticketRepository.update(ticketId, { status: TICKET_STATUS.CANCELLED, cancelledAt: new Date() });
};
