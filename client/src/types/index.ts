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

export const PERIOD_OPTIONS = [
  'Period 1',
  'Period 2',
  'Period 3',
  'Period 4',
  'Period 5',
  'Period 6',
  'Period 7',
  'Period 8',
] as const;

export type ClassOption = (typeof CLASS_OPTIONS)[number];
export type SectionOption = (typeof SECTION_OPTIONS)[number];
export type SessionTypeOption = (typeof SESSION_TYPE_OPTIONS)[number];

export interface UserProfile {
  id: string;
  username: string;
  name: string;
  profileImage?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AttendanceCounts {
  totalStrength: number;
  todayPresent: number;
  leave: number;
  notRespond: number;
  onDuty: number;
  staffWard: number;
}

export interface PhotoAttachment {
  _id?: string;
  imageUrl: string;
  publicId: string;
  latitude?: number | null;
  longitude?: number | null;
  accuracy?: number | null;
  capturedAt?: string | null;
  locationSource?: 'gps' | 'manual' | 'unavailable';
  locationLabel?: string;
}

export interface ClassSession {
  _id: string;
  serialNumber: number;
  date: string;
  period: string;
  startTime?: string;
  endTime?: string;
  className: ClassOption;
  section: SectionOption;
  sessionType: SessionTypeOption;
  attendance: AttendanceCounts;
  todaysTopic: string;
  topicDescription: string;
  studentsProgress: string;
  photos: PhotoAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceStatistics {
  totalSessions: number;
  totalStrength: number;
  totalPresent: number;
  totalLeave: number;
  totalNotRespond: number;
  totalOnDuty: number;
  totalStaffWard: number;
  attendancePercentage: number;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface GalleryPhotoItem {
  photoId: string;
  sessionId: string;
  serialNumber: number;
  date: string;
  period: string;
  className: ClassOption;
  section: SectionOption;
  sessionType: SessionTypeOption;
  todaysTopic: string;
  imageUrl: string;
  publicId: string;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  capturedAt: string | null;
  locationSource: 'gps' | 'manual' | 'unavailable';
  locationLabel: string;
}

export interface SessionFilters {
  startDate?: string;
  endDate?: string;
  month?: string;
  className?: string;
  section?: string;
  sessionType?: string;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}
