import { Router } from 'express';
import healthRoutes from './health.routes.js';
import sessionsRoutes from './sessions.routes.js';
import eventsRoutes from './events.routes.js';
import usersRoutes from './users.routes.js';
import ticketsRoutes from './tickets.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/sessions', sessionsRoutes);
router.use('/events', eventsRoutes);
router.use('/users', usersRoutes);
router.use('/tickets', ticketsRoutes);

export default router;
