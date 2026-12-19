import mongoose from 'mongoose';
import { TicketModel, TICKET_STATUS } from '../models/ticket.model.js';

export class TicketDAO {
  create(data) {
    return TicketModel.create(data).then((doc) => doc.toObject());
  }

  findById(id) {
    return TicketModel.findById(id).lean();
  }

  findActiveByUserAndEvent(userId, eventId) {
    return TicketModel.findOne({ user: userId, event: eventId, status: { $ne: TICKET_STATUS.CANCELLED } }).lean();
  }

  // Suma de "quantity" de los tickets que ocupan cupo (los cancelados no cuentan).
  async sumActiveQuantity(eventId) {
    const [row] = await TicketModel.aggregate([
      { $match: { event: new mongoose.Types.ObjectId(String(eventId)), status: { $ne: TICKET_STATUS.CANCELLED } } },
      { $group: { _id: null, total: { $sum: '$quantity' } } },
    ]);
    return row ? row.total : 0;
  }

  findByUser(userId) {
    return TicketModel.find({ user: userId })
      .sort({ createdAt: -1 })
      .populate('event', 'title date location status')
      .lean();
  }

  findByEvent(eventId) {
    return TicketModel.find({ event: eventId })
      .sort({ createdAt: -1 })
      .populate('user', 'first_name last_name email')
      .lean();
  }

  update(id, data) {
    return TicketModel.findByIdAndUpdate(id, data, { new: true, runValidators: true }).lean();
  }
}
