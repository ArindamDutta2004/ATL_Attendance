import mongoose, { Document, Schema } from 'mongoose';

export const CLASS_OPTIONS = [
  'Class VI',
  'Class VII',
  'Class VIII',
  'Class IX',
  'Class X',
  'Class XI',
  'Class XII',
] as const;

export const SECTION_OPTIONS = ['Section A', 'Section B'] as const;

export const SESSION_TYPE_OPTIONS = [
  'Regular',
  'Arrangement',
  'Remedial',
  'Supervision',
] as const;

export interface IPhotoAttachment {
  _id?: mongoose.Types.ObjectId;
  imageUrl: string;
  publicId: string;
  latitude?: number | null;
  longitude?: number | null;
  accuracy?: number | null;
  capturedAt?: Date | null;
  locationSource?: 'gps' | 'manual' | 'unavailable';
  locationLabel?: string;
}

export interface IAttendanceCounts {
  totalStrength: number;
  todayPresent: number;
  leave: number;
  notRespond: number;
  onDuty: number;
  staffWard: number;
}

export interface ISession extends Document {
  serialNumber: number;
  date: Date;
  period: string;
  startTime: string;
  endTime: string;
  className: (typeof CLASS_OPTIONS)[number];
  section: (typeof SECTION_OPTIONS)[number];
  attendance: IAttendanceCounts;
  sessionType: (typeof SESSION_TYPE_OPTIONS)[number];
  todaysTopic: string;
  topicDescription: string;
  studentsProgress: string;
  photos: IPhotoAttachment[];
  createdAt: Date;
  updatedAt: Date;
}

const photoSchema = new Schema<IPhotoAttachment>(
  {
    imageUrl: { type: String, required: true },
    publicId: { type: String, required: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    accuracy: { type: Number, default: null },
    capturedAt: { type: Date, default: null },
    locationSource: {
      type: String,
      enum: ['gps', 'manual', 'unavailable'],
      default: 'unavailable',
    },
    locationLabel: { type: String, default: '' },
  },
  { _id: true }
);

const attendanceSchema = new Schema<IAttendanceCounts>(
  {
    totalStrength: { type: Number, required: true, min: 0 },
    todayPresent: { type: Number, required: true, min: 0 },
    leave: { type: Number, required: true, min: 0 },
    notRespond: { type: Number, required: true, min: 0 },
    onDuty: { type: Number, required: true, min: 0 },
    staffWard: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const sessionSchema = new Schema<ISession>(
  {
    serialNumber: { type: Number, required: true, unique: true, index: true },
    date: { type: Date, required: true, index: true },
    period: { type: String, required: true, trim: true },
    startTime: { type: String, default: '', trim: true },
    endTime: { type: String, default: '', trim: true },
    className: { type: String, required: true, enum: CLASS_OPTIONS, index: true },
    section: { type: String, required: true, enum: SECTION_OPTIONS, index: true },
    attendance: {
      type: attendanceSchema,
      required: true,
      validate: {
        validator: function (val: IAttendanceCounts) {
          const sum =
            val.todayPresent +
            val.leave +
            val.notRespond +
            val.onDuty +
            val.staffWard;
          return val.totalStrength === sum;
        },
        message:
          'Total Strength must equal Today Present + Leave + Not Respond + On Duty + Staff Ward.',
      },
    },
    sessionType: {
      type: String,
      required: true,
      enum: SESSION_TYPE_OPTIONS,
      index: true,
    },
    todaysTopic: { type: String, required: true, trim: true },
    topicDescription: { type: String, default: '', trim: true },
    studentsProgress: { type: String, default: '', trim: true },
    photos: { type: [photoSchema], default: [] },
  },
  { timestamps: true }
);

sessionSchema.index({ date: -1, serialNumber: -1 });

export const Session = mongoose.model<ISession>('Session', sessionSchema);
