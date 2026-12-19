import { EventDAO } from '../dao/event.dao.js';

class EventRepository {
  constructor(dao) {
    this.dao = dao;
  }

  list(filter, options) {
    return this.dao.paginate(filter, options);
  }

  getById(id) {
    return this.dao.findById(id);
  }

  create(data) {
    return this.dao.create(data);
  }

  update(id, data) {
    return this.dao.update(id, data);
  }
}

export const eventRepository = new EventRepository(new EventDAO());
