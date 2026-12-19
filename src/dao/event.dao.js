import { EventModel } from '../models/event.model.js';

// El DAO es la única capa que habla directamente con Mongoose.
export class EventDAO {
  async paginate(filter, { page, limit, sort }) {
    const [docs, total] = await Promise.all([
      EventModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      EventModel.countDocuments(filter),
    ]);
    return { docs, total };
  }

  findById(id) {
    return EventModel.findById(id).lean();
  }

  create(data) {
    return EventModel.create(data).then((doc) => doc.toObject());
  }

  update(id, data) {
    return EventModel.findByIdAndUpdate(id, data, { new: true, runValidators: true }).lean();
  }
}
