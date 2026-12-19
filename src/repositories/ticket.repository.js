import { TicketDAO } from '../dao/ticket.dao.js';

class TicketRepository {
  constructor(dao) {
    this.dao = dao;
  }

  create(data) {
    return this.dao.create(data);
  }

  getById(id) {
    return this.dao.findById(id);
  }

  getActiveByUserAndEvent(userId, eventId) {
    return this.dao.findActiveByUserAndEvent(userId, eventId);
  }

  countReservedSeats(eventId) {
    return this.dao.sumActiveQuantity(eventId);
  }

  getByUser(userId) {
    return this.dao.findByUser(userId);
  }

  getByEvent(eventId) {
    return this.dao.findByEvent(eventId);
  }

  update(id, data) {
    return this.dao.update(id, data);
  }
}

export const ticketRepository = new TicketRepository(new TicketDAO());
