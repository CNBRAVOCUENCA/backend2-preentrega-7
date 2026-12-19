// Crea un usuario con un rol específico (admin u organizer), que no se pueden crear desde el registro público.
// Uso: npm run create-user -- <email> <password> <role> [nombre] [apellido]
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { userRepository } from '../repositories/user.repository.js';
import { createHash } from '../utils/hash.js';
import { normalizeEmail, MIN_PASSWORD_LENGTH } from '../utils/validators.js';
import { ROLES } from '../models/user.model.js';

const [email, password, role, firstName = 'Nombre', lastName = 'Apellido'] = process.argv.slice(2);

const run = async () => {
  if (!email || !password || !Object.values(ROLES).includes(role)) {
    console.log('Uso: npm run create-user -- <email> <password> <user|organizer|admin> [nombre] [apellido]');
    process.exit(1);
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    console.log(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`);
    process.exit(1);
  }
  await connectDB();
  const normalized = normalizeEmail(email);
  if (await userRepository.getByEmail(normalized)) {
    console.log('Ya existe un usuario con ese email');
  } else {
    await userRepository.create({
      first_name: firstName,
      last_name: lastName,
      email: normalized,
      password: await createHash(password),
      role,
    });
    console.log(`Usuario ${normalized} creado con rol ${role}`);
  }
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
