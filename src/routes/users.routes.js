import { Router } from 'express';
import { auth } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';
import { ROLES } from '../models/user.model.js';
import { getUsers } from '../controllers/users.controller.js';

const router = Router();

// Ruta administrativa: solo admin.
router.get('/', auth, authorize(ROLES.ADMIN), getUsers);

export default router;
