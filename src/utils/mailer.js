import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const isConfigured = () => Boolean(env.mail.host && env.mail.user && env.mail.pass && env.mail.from);

let transporter = null;
const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.mail.host,
      port: env.mail.port,
      secure: env.mail.port === 465,
      auth: { user: env.mail.user, pass: env.mail.pass },
    });
  }
  return transporter;
};

// Envía un email. Si faltan las variables MAIL_* o el envío falla, se registra en consola
// y la inscripción sigue siendo válida (el email no debe romper el flujo principal).
export const sendMail = async ({ to, subject, html }) => {
  if (!isConfigured()) {
    console.warn('[mail] Variables MAIL_* no configuradas: no se envió el email a', to);
    return { sent: false };
  }
  try {
    await getTransporter().sendMail({ from: env.mail.from, to, subject, html });
    return { sent: true };
  } catch (error) {
    console.error('[mail] Error al enviar el email:', error.message);
    return { sent: false };
  }
};
