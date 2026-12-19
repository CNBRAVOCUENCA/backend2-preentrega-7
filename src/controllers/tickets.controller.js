import * as ticketsService from '../services/tickets.service.js';

export const enroll = async (req, res, next) => {
  try {
    const result = await ticketsService.enroll(req.params.eid, req.user, req.body);
    res.status(201).json({ status: 'success', message: 'Inscripción confirmada', payload: result });
  } catch (error) {
    next(error);
  }
};

export const myTickets = async (req, res, next) => {
  try {
    const tickets = await ticketsService.listMyTickets(req.user);
    res.status(200).json({ status: 'success', payload: tickets });
  } catch (error) {
    next(error);
  }
};

export const eventTickets = async (req, res, next) => {
  try {
    const result = await ticketsService.listEventTickets(req.params.eid, req.user);
    res.status(200).json({ status: 'success', payload: result });
  } catch (error) {
    next(error);
  }
};

export const cancel = async (req, res, next) => {
  try {
    const ticket = await ticketsService.cancelTicket(req.params.tid, req.user);
    res.status(200).json({ status: 'success', message: 'Ticket cancelado', payload: ticket });
  } catch (error) {
    next(error);
  }
};
