import { userRepository } from '../repositories/user.repository.js';
import { toUserDTO } from '../utils/user.dto.js';

export const listUsers = async () => {
  const users = await userRepository.getAll();
  return users.map(toUserDTO);
};
