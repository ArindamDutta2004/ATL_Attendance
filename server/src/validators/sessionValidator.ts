import { z } from 'zod';
import {
  CLASS_OPTIONS,
  SECTION_OPTIONS,
  SESSION_TYPE_OPTIONS,
} from '../models/Session.js';

const nonNegInt = z.coerce
  .number()
  .int('Must be a whole number')
  .min(0, 'Cannot be negative');

export const attendanceSchema = z
  .object({
    totalStrength: nonNegInt,
    todayPresent: nonNegInt,
    leave: nonNegInt,
    notRespond: nonNegInt,
    onDuty: nonNegInt,
    staffWard: nonNegInt,
  })
  .refine(
    (a) =>
      a.totalStrength ===
      a.todayPresent + a.leave + a.notRespond + a.onDuty + a.staffWard,
    {
      message:
        'Total Strength must equal Today Present + Leave + Not Respond + On Duty + Staff Ward.',
    }
  );

export const photoMetadataSchema = z.object({
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  accuracy: z.number().min(0).nullable().optional(),
  capturedAt: z.string().datetime().nullable().optional(),
  locationSource: z.enum(['gps', 'manual', 'unavailable']).optional().default('unavailable'),
  locationLabel: z.string().trim().max(180).optional().default(''),
});

const time24hRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const sessionPayloadSchema = z
  .object({
    serialNumber: z.coerce
      .number()
      .int('Serial number must be a whole number')
      .min(1, 'Serial number must be at least 1')
      .optional(),
    date: z.string().min(1, 'Date is required'),
    period: z.string().trim().min(1, 'Period is required').max(40),
    startTime: z
      .string()
      .trim()
      .regex(time24hRegex, 'Starting timing must be in HH:MM format'),
    endTime: z
      .string()
      .trim()
      .regex(time24hRegex, 'Ending timing must be in HH:MM format'),
    className: z.enum(CLASS_OPTIONS),
    section: z.enum(SECTION_OPTIONS),
    sessionType: z.enum(SESSION_TYPE_OPTIONS),
    attendance: attendanceSchema,
    todaysTopic: z.string().trim().min(2, "Today's topic is required").max(300),
    topicDescription: z.string().trim().max(5000).optional().default(''),
    studentsProgress: z.string().trim().max(5000).optional().default(''),
  })
  .refine((data) => data.endTime > data.startTime, {
    message: 'Ending timing must be later than starting timing.',
    path: ['endTime'],
  });
