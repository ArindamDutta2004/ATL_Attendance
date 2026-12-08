import { api, buildQueryString } from './api';
import type {
  AttendanceStatistics,
  ClassSession,
  GalleryPhotoItem,
  PaginationInfo,
  SessionFilters,
  UserProfile,
} from '../types';

export const authService = {
  async login(username: string, password: string, rememberMe = true) {
    const { data } = await api.post<{ success: boolean; user: UserProfile }>('/auth/login', {
      username,
      password,
      rememberMe,
    });
    return data.user;
  },
  async logout() {
    await api.post('/auth/logout');
  },
  async getMe() {
    const { data } = await api.get<{ success: boolean; user: UserProfile }>('/auth/me');
    return data.user;
  },
  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    const { data } = await api.post<{ success: boolean; message: string }>(
      '/auth/change-password',
      payload
    );
    return data;
  },
  async updateProfile(name: string, file?: File | null) {
    const formData = new FormData();
    formData.append('name', name);
    if (file) formData.append('profileImage', file);
    const { data } = await api.put<{ success: boolean; user: UserProfile }>(
      '/auth/profile',
      formData
    );
    return data.user;
  },
  async getSystemStatus() {
    const { data } = await api.get('/auth/system-status');
    return data.status;
  },
};

export interface PendingPhotoUpload {
  file: File;
  previewUrl: string;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  capturedAt: string | null;
  locationSource: 'gps' | 'manual' | 'unavailable';
  locationLabel: string;
}

export const sessionService = {
  async getNextSerial() {
    const { data } = await api.get<{ success: boolean; nextSerialNumber: number }>(
      '/sessions/next-serial'
    );
    return data.nextSerialNumber;
  },
  async list(filters: SessionFilters = {}) {
    const qs = buildQueryString(filters as Record<string, string | number | undefined>);
    const { data } = await api.get<{
      success: boolean;
      sessions: ClassSession[];
      pagination: PaginationInfo;
    }>(`/sessions${qs ? `?${qs}` : ''}`);
    return data;
  },
  async getById(id: string) {
    const { data } = await api.get<{ success: boolean; session: ClassSession }>(`/sessions/${id}`);
    return data.session;
  },
  async create(
    payload: Record<string, unknown>,
    photos: PendingPhotoUpload[],
    onProgress?: (pct: number) => void
  ) {
    const formData = new FormData();
    formData.append('payload', JSON.stringify(payload));
    formData.append(
      'photoMetadata',
      JSON.stringify(
        photos.map((p) => ({
          latitude: p.latitude,
          longitude: p.longitude,
          accuracy: p.accuracy,
          capturedAt: p.capturedAt,
          locationSource: p.locationSource,
          locationLabel: p.locationLabel,
        }))
      )
    );
    photos.forEach((p) => formData.append('photos', p.file));

    const { data } = await api.post<{ success: boolean; message: string; session: ClassSession }>(
      '/sessions',
      formData,
      {
        onUploadProgress: (evt) => {
          if (onProgress && evt.total) {
            onProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      }
    );
    return data;
  },
  async update(
    id: string,
    payload: Record<string, unknown>,
    retainedPhotoIds: string[],
    newPhotos: PendingPhotoUpload[],
    onProgress?: (pct: number) => void
  ) {
    const formData = new FormData();
    formData.append('payload', JSON.stringify({ ...payload, retainedPhotoIds }));
    formData.append('retainedPhotoIds', JSON.stringify(retainedPhotoIds));
    formData.append(
      'photoMetadata',
      JSON.stringify(
        newPhotos.map((p) => ({
          latitude: p.latitude,
          longitude: p.longitude,
          accuracy: p.accuracy,
          capturedAt: p.capturedAt,
          locationSource: p.locationSource,
          locationLabel: p.locationLabel,
        }))
      )
    );
    newPhotos.forEach((p) => formData.append('photos', p.file));

    const { data } = await api.put<{ success: boolean; message: string; session: ClassSession }>(
      `/sessions/${id}`,
      formData,
      {
        onUploadProgress: (evt) => {
          if (onProgress && evt.total) {
            onProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      }
    );
    return data;
  },
  async remove(id: string) {
    const { data } = await api.delete<{ success: boolean; message: string }>(`/sessions/${id}`);
    return data;
  },
};

export const attendanceService = {
  async getSummary(filters: SessionFilters = {}) {
    const qs = buildQueryString(filters as Record<string, string | number | undefined>);
    const { data } = await api.get<{
      success: boolean;
      summary: AttendanceStatistics & { sessionsThisMonth: number; todayIst: string };
      todaysClasses: ClassSession[];
      recentActivity: ClassSession[];
      chartData: Array<{
        label: string;
        date: string;
        present: number;
        total: number;
        rate: number;
      }>;
    }>(`/attendance/summary${qs ? `?${qs}` : ''}`);
    return data;
  },
  async getRegister(filters: SessionFilters = {}) {
    const qs = buildQueryString(filters as Record<string, string | number | undefined>);
    const { data } = await api.get<{
      success: boolean;
      records: ClassSession[];
      statistics: AttendanceStatistics;
      pagination: PaginationInfo;
    }>(`/attendance/register${qs ? `?${qs}` : ''}`);
    return data;
  },
  async downloadExport(type: 'pdf' | 'excel', filters: SessionFilters = {}) {
    const qs = buildQueryString(filters as Record<string, string | number | undefined>);
    const response = await api.get(`/attendance/export/${type}${qs ? `?${qs}` : ''}`, {
      responseType: 'blob',
    });
    const ext = type === 'pdf' ? 'pdf' : 'xlsx';
    const blob = new Blob([response.data], {
      type:
        type === 'pdf'
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ATL_Tracker_Attendance.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const calendarService = {
  async getMonth(params: { month?: string; startDate?: string; endDate?: string }) {
    const qs = buildQueryString(params);
    const { data } = await api.get<{
      success: boolean;
      sessions: ClassSession[];
      byDate: Record<string, ClassSession[]>;
    }>(`/calendar${qs ? `?${qs}` : ''}`);
    return data;
  },
};

export const galleryService = {
  async list(filters: SessionFilters = {}) {
    const qs = buildQueryString(filters as Record<string, string | number | undefined>);
    const { data } = await api.get<{
      success: boolean;
      photos: GalleryPhotoItem[];
      total: number;
    }>(`/gallery${qs ? `?${qs}` : ''}`);
    return data;
  },
  async removePhoto(photoId: string) {
    const { data } = await api.delete<{ success: boolean; message: string }>(
      `/gallery/${photoId}`
    );
    return data;
  },
};

export const progressService = {
  async getSummary(filters: SessionFilters = {}) {
    const qs = buildQueryString(filters as Record<string, string | number | undefined>);
    const { data } = await api.get(`/progress/summary${qs ? `?${qs}` : ''}`);
    return data;
  },
  async getTrends(filters: SessionFilters = {}) {
    const qs = buildQueryString(filters as Record<string, string | number | undefined>);
    const { data } = await api.get(`/progress/trends${qs ? `?${qs}` : ''}`);
    return data;
  },
  async downloadPdf(filters: SessionFilters = {}) {
    const qs = buildQueryString(filters as Record<string, string | number | undefined>);
    const response = await api.get(`/progress/export/pdf${qs ? `?${qs}` : ''}`, {
      responseType: 'blob',
    });
    const blob = new Blob([response.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ATL_Tracker_Progress_Report.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const aiService = {
  async generate(payload: {
    type:
      | 'topic_description'
      | 'students_progress'
      | 'activity_summary'
      | 'lesson_plan'
      | 'project_ideas'
      | 'improve_language';
    prompt: string;
    className?: string;
    section?: string;
    todaysTopic?: string;
  }) {
    const { data } = await api.post<{ success: boolean; text: string }>('/ai/generate', payload);
    return data.text;
  },
  async chat(message: string, history: Array<{ role: 'user' | 'assistant'; content: string }>) {
    const { data } = await api.post<{ success: boolean; reply: string }>('/ai/chat', {
      message,
      history,
    });
    return data.reply;
  },
  async analyzeAttendance(payload: {
    question: string;
    month?: string;
    startDate?: string;
    endDate?: string;
    className?: string;
  }) {
    const { data } = await api.post<{ success: boolean; analysis: string }>(
      '/ai/analyze-attendance',
      payload
    );
    return data.analysis;
  },
  async monthlyReport(month?: string) {
    const { data } = await api.post<{ success: boolean; month: string; report: string }>(
      '/ai/monthly-report',
      { month }
    );
    return data;
  },
};
