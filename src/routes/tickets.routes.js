import { Router } from 'express';
import { auth } from '../middlewares/auth.middleware.js';
import { myTickets, cancel } from '../controllers/tickets.controller.js';

const router = Router();

router.get('/my-tickets', auth, myTickets);
router.patch('/:tid/cancel', auth, cancel);

export default router;
