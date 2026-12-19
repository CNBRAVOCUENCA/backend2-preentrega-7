import { sendMail } from '../utils/mailer.js';

const formatDate = (date) =>
  new Date(date).toLocaleString('es-AR', { dateStyle: 'full', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires' });

export const sendTicketConfirmation = ({ email, ticket, event }) =>
  sendMail({
    to: email,
    subject: `Inscripción confirmada: ${event.title}`,
    html: `
      <h2>¡Tu inscripción está confirmada!</h2>
      <p><b>Evento:</b> ${event.title}</p>
      <p><b>Fecha:</b> ${formatDate(event.date)}</p>
      <p><b>Lugar:</b> ${event.location}</p>
      <p><b>Cantidad de entradas:</b> ${ticket.quantity}</p>
      <p><b>Código de reserva:</b> ${ticket.reservationCode}</p>
      <p>Te esperamos.</p>`,
  });
