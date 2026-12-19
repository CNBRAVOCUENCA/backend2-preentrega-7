import { listUsers } from '../services/users.service.js';

export const getUsers = async (req, res, next) => {
  try {
    const users = await listUsers();
    res.status(200).json({ status: 'success', payload: users });
  } catch (error) {
    next(error);
  }
};
