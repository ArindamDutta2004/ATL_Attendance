import mongoose, { Schema } from 'mongoose';

interface ICounter {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 },
});

export const Counter = mongoose.model<ICounter>('Counter', counterSchema);

export async function getNextSerialNumber(SessionModel: mongoose.Model<any>): Promise<number> {
  // Ensure counter is never behind max existing serialNumber
  const existingCounter = await Counter.findById('session_serial');
  if (!existingCounter) {
    const maxDoc = (await SessionModel.findOne()
      .sort({ serialNumber: -1 })
      .select('serialNumber')
      .lean()) as { serialNumber?: number } | null;
    const initialSeq = maxDoc && typeof maxDoc.serialNumber === 'number' ? maxDoc.serialNumber : 0;
    try {
      await Counter.create({ _id: 'session_serial', seq: initialSeq });
    } catch {
      // Ignore duplicate key race if created concurrently
    }
  }

  const updated = await Counter.findOneAndUpdate(
    { _id: 'session_serial' },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return updated.seq;
}

export async function syncCounterAtLeast(value: number): Promise<void> {
  await Counter.findOneAndUpdate(
    { _id: 'session_serial' },
    { $max: { seq: value } },
    { upsert: true }
  );
}
