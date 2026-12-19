import * as eventsService from '../services/events.service.js';

// Los controllers solo manejan request/response; la lógica está en el service.

export const getEvents = async (req, res, next) => {
  try {
    const result = await eventsService.listEvents(req.query);
    res.status(200).json({ status: 'success', ...result });
  } catch (error) {
    next(error);
  }
};

export const getEventById = async (req, res, next) => {
  try {
    const event = await eventsService.getEvent(req.params.id);
    res.status(200).json({ status: 'success', payload: event });
  } catch (error) {
    next(error);
  }
};

export const createEvent = async (req, res, next) => {
  try {
    const event = await eventsService.createEvent(req.body, req.user);
    res.status(201).json({ status: 'success', message: 'Evento creado', payload: event });
  } catch (error) {
    next(error);
  }
};

export const updateEvent = async (req, res, next) => {
  try {
    const event = await eventsService.updateEvent(req.params.id, req.body, req.user);
    res.status(200).json({ status: 'success', message: 'Evento actualizado', payload: event });
  } catch (error) {
    next(error);
  }
};

export const changeEventStatus = async (req, res, next) => {
  try {
    const event = await eventsService.changeEventStatus(req.params.id, req.body?.status, req.user);
    res.status(200).json({ status: 'success', message: `Estado actualizado a ${event.status}`, payload: event });
  } catch (error) {
    next(error);
  }
};
