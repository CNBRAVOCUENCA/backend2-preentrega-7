import { Router } from 'express';
import { auth } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';
import { ROLES } from '../models/user.model.js';
import {
  getEvents,
  getEventById,
  createEvent,
  updateEvent,
  changeEventStatus,
} from '../controllers/events.controller.js';
import { enroll, eventTickets } from '../controllers/tickets.controller.js';

const router = Router();
const canManageEvents = [auth, authorize(ROLES.ORGANIZER, ROLES.ADMIN)];

// Públicas
router.get('/', getEvents);
router.get('/:id', getEventById);

// organizer o admin. Que sea el dueño (o admin) se valida en el service.
router.post('/', ...canManageEvents, createEvent);
router.put('/:id', ...canManageEvents, updateEvent);
router.patch('/:id/status', ...canManageEvents, changeEventStatus);

// Inscripciones
router.post('/:eid/tickets', auth, enroll);
router.get('/:eid/tickets', ...canManageEvents, eventTickets);

export default router;
