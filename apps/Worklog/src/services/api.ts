/**
 * API Service for Worklog Mobile App
 * Complete integration with Backend: https://worklog.bulu.in/api
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const API_BASE_URL = 'https://worklog.bulu.in/api';

export interface RegisterPayload {
  companyName: string;
  ownerName: string;
  mobile: string;
  countryCode?: string;
  email: string;
  password: string;
  address?: string;
}

export interface LoginPayload {
  contactInput: string;
  countryCode?: string;
  passwordInput: string;
}

export interface AuthResponse {
  token: string;
  user: {
    id: string;
    cid?: number;
    sid?: number;
    name: string;
    mobile: string;
    email?: string;
    companyName?: string;
    role: string;
    profile_pic?: string;
  };
  message: string;
}

/**
 * Helper to parse FastAPI errors cleanly
 */
export function parseFastAPIError(data: any, fallbackMessage: string): string {
  if (!data) return fallbackMessage;
  if (typeof data === 'string') return data;
  if (typeof data.detail === 'string') return data.detail;
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    const firstErr = data.detail[0];
    if (firstErr.msg) {
      const field = Array.isArray(firstErr.loc) ? firstErr.loc[firstErr.loc.length - 1] : '';
      return field ? `${field}: ${firstErr.msg}` : firstErr.msg;
    }
  }
  if (data.message) return data.message;
  return fallbackMessage;
}

// In-memory token storage
let authToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export const getAuthToken = () => authToken;

export const getStoredUser = async (): Promise<any | null> => {
  try {
    const raw = await AsyncStorage.getItem('@worklog_current_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/**
 * Universal authenticated fetch helper
 */
async function fetchWithAuth(endpoint: string, options: RequestInit = {}): Promise<any> {
  let token = authToken;
  if (!token) {
    try {
      token = await AsyncStorage.getItem('@worklog_auth_token');
      if (token) authToken = token;
    } catch {}
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (!headers['Content-Type'] && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const url = endpoint.startsWith('http')
    ? endpoint
    : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(parseFastAPIError(data, `Request failed with status ${response.status}`));
  }

  return data;
}

export const api = {
  /* =======================================================================
   * 1. 🔐 Authentication & Password Recovery
   * ======================================================================= */
  login: async (payload: LoginPayload): Promise<AuthResponse> => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          contactInput: payload.contactInput.trim(),
          countryCode: payload.countryCode || '+91',
          passwordInput: payload.passwordInput,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(parseFastAPIError(data, 'Invalid email/phone or password.'));
      }

      if (data.token) {
        setAuthToken(data.token);
        try {
          await AsyncStorage.setItem('@worklog_auth_token', data.token);
        } catch {}
      }

      return data;
    } catch (err: any) {
      throw new Error(err.message || 'Cannot connect to server.');
    }
  },

  register: async (payload: RegisterPayload): Promise<AuthResponse> => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          companyName: payload.companyName.trim(),
          ownerName: payload.ownerName.trim(),
          mobile: payload.mobile.trim(),
          countryCode: payload.countryCode || '+91',
          email: payload.email.trim().toLowerCase(),
          password: payload.password,
          address: payload.address?.trim() || '',
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(parseFastAPIError(data, 'Registration failed.'));
      }

      if (data.token) {
        setAuthToken(data.token);
        try {
          await AsyncStorage.setItem('@worklog_auth_token', data.token);
        } catch {}
      }

      return data;
    } catch (err: any) {
      throw new Error(err.message || 'Cannot register account.');
    }
  },

  logout: async (payload?: { sid?: number | string; cid?: number | string; role?: string }) => {
    try {
      const data = await fetchWithAuth('/auth/logout', {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      }).catch(() => ({ status: true, message: 'Logged out' }));

      setAuthToken(null);
      try {
        await AsyncStorage.removeItem('@worklog_auth_token');
        await AsyncStorage.removeItem('@worklog_current_user');
      } catch {}

      return data;
    } catch {
      setAuthToken(null);
      return { status: true, message: 'Session cleared' };
    }
  },

  sendForgotOtp: async (emailOrMobile: string) => {
    const clean = emailOrMobile.trim();
    const cleanDigits = clean.replace(/\D/g, '');
    const isEmail = clean.includes('@');
    const identifier = isEmail
      ? clean.toLowerCase()
      : (cleanDigits.length >= 10 ? cleanDigits.slice(-10) : cleanDigits);

    // Backend endpoint expects `{ email: identifier }` for both email and mobile numbers.
    // Sending `{ mobile: ... }` causes FastAPI 422 error ("Field required: email").
    return fetchWithAuth('/auth/forgot-password/send-otp', {
      method: 'POST',
      body: JSON.stringify({ email: identifier }),
    });
  },

  verifyForgotOtp: async (otp: string, emailOrContact?: string) => {
    const clean = (emailOrContact || '').trim();
    const cleanDigits = clean.replace(/\D/g, '');
    const isEmail = clean.includes('@');
    const identifier = clean
      ? (isEmail ? clean.toLowerCase() : (cleanDigits.length >= 10 ? cleanDigits.slice(-10) : cleanDigits))
      : undefined;

    return fetchWithAuth('/auth/forgot-password/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        otp: otp.trim(),
        email: identifier,
        contact: identifier,
      }),
    });
  },

  resetPassword: async (resetToken: string, newPassword: string) => {
    return fetchWithAuth('/auth/forgot-password/reset', {
      method: 'POST',
      body: JSON.stringify({
        reset_token: resetToken,
        new_password: newPassword,
      }),
    });
  },

  changePassword: async (payload: {
    currentPassword?: string;
    oldPassword?: string;
    old_password?: string;
    newPassword?: string;
    new_password?: string;
    role?: string;
    email?: string;
    user_id?: string | number;
    [key: string]: any;
  }) => {
    return fetchWithAuth('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        old_password: payload.old_password || payload.currentPassword || payload.oldPassword,
        new_password: payload.new_password || payload.newPassword,
      }),
    });
  },

  /* =======================================================================
   * 2. 👤 Profile & User Management
   * ======================================================================= */
  getCurrentUser: async () => {
    return fetchWithAuth('/user/me', { method: 'GET' });
  },

  getCompanyProfile: async () => {
    const res = await fetchWithAuth('/company/profile', { method: 'GET' });
    return res?.data || res;
  },

  getStaffProfile: async (sid?: string | number) => {
    const q = sid ? `?sid=${sid}` : '';
    const res = await fetchWithAuth(`/staff/profile${q}`, { method: 'GET' });
    return res?.data || res;
  },

  getProfile: async (params?: { role?: string; email?: string; cid?: string | number; sid?: string | number }) => {
    try {
      const me = await fetchWithAuth('/user/me', { method: 'GET' });
      return me;
    } catch {
      if (params?.role === 'staff') {
        return api.getStaffProfile(params.sid);
      }
      return api.getCompanyProfile();
    }
  },

  updateProfile: async (payload: any) => {
    return fetchWithAuth('/profile/update', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  uploadProfileImage: async (imagePayload: { profile_pic?: string; image?: string }) => {
    return fetchWithAuth('/profile/image/update', {
      method: 'POST',
      body: JSON.stringify(imagePayload),
    });
  },

  /* =======================================================================
   * 3. 👥 Setup — Staff Management
   * ======================================================================= */
  listStaff: async (params?: { cid?: string | number }): Promise<any[]> => {
    try {
      const q = params?.cid ? `?cid=${params.cid}` : '';
      const res = await fetchWithAuth(`/company/staff/list${q}`, { method: 'GET' });
      return Array.isArray(res) ? res : (res?.data || res?.staff || []);
    } catch {
      return [];
    }
  },

  registerStaff: async (payload: {
    name: string;
    email: string;
    mobile: string;
    password?: string;
    department?: string;
    designation?: string;
    countryCode?: string;
  }) => {
    return fetchWithAuth('/company/staff/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateStaff: async (sid: string | number, payload: any) => {
    return fetchWithAuth(`/company/staff/${sid}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  getStaffUsage: async (sid: string | number) => {
    return fetchWithAuth(`/company/staff/${sid}/usage`, { method: 'GET' });
  },

  deleteStaff: async (sid: string | number) => {
    return fetchWithAuth(`/company/staff/${sid}`, { method: 'DELETE' });
  },

  /* =======================================================================
   * 4. 🏷️ Setup — Worktype Management
   * ======================================================================= */
  getWorktypes: async (): Promise<Array<{ wid: number; worktype: string }>> => {
    try {
      const res = await fetchWithAuth('/worktypes', { method: 'GET' });
      const list = Array.isArray(res) ? res : (res?.data || []);
      return list.map((item: any) => ({
        wid: item.wid || item.id,
        worktype: item.worktype || item.name || 'General',
      }));
    } catch {
      return [
        { wid: 1, worktype: 'Development' },
        { wid: 2, worktype: 'Design' },
        { wid: 3, worktype: 'Testing' },
        { wid: 4, worktype: 'General' },
      ];
    }
  },

  createWorktype: async (payload: { worktype: string; staff_ids?: number[] }) => {
    return fetchWithAuth('/worktypes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateWorktype: async (wid: number | string, payload: { worktype: string; staff_ids?: number[] }) => {
    return fetchWithAuth(`/worktypes/${wid}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  getWorktypeUsage: async (wid: number | string) => {
    return fetchWithAuth(`/company/worktype/${wid}/usage`, { method: 'GET' });
  },

  deleteWorktype: async (wid: number | string) => {
    return fetchWithAuth(`/worktypes/${wid}`, { method: 'DELETE' });
  },

  /* =======================================================================
   * 5. ⏱️ Worklog Management
   * ======================================================================= */
  submitWorklog: async (payload: {
    worklog_type?: string;
    wid?: number | string;
    start_time: string;
    end_time?: string;
    start_date: string;
    end_date?: string;
    worklog?: string;
    specific?: string;
    role?: string;
    cid?: number | string;
    sid?: number | string;
  }) => {
    const user = await getStoredUser();
    const role = payload.role || user?.role || 'company';
    const cid = payload.cid || user?.cid;
    const sid = payload.sid || (role === 'staff' ? user?.id || user?.sid : undefined);

    return fetchWithAuth('/worklog/submit', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        role,
        cid,
        sid,
      }),
    });
  },

  listWorklogs: async (params?: {
    startDate?: string;
    endDate?: string;
    start_date?: string;
    end_date?: string;
    sid?: number | string;
    cid?: number | string;
    role?: string;
    limit?: number;
    offset?: number;
  }): Promise<any[]> => {
    try {
      const user = await getStoredUser();
      const query = new URLSearchParams();
      const role = params?.role || user?.role || 'company';
      query.append('role', role);

      const cid = params?.cid || user?.cid;
      if (cid) query.append('cid', String(cid));

      const sid = params?.sid || (role === 'staff' ? user?.id || user?.sid : undefined);
      if (sid) query.append('sid', String(sid));

      const sDate = params?.startDate || params?.start_date;
      const eDate = params?.endDate || params?.end_date;
      if (sDate) query.append('start_date', sDate);
      if (eDate) query.append('end_date', eDate);
      if (params?.limit) query.append('limit', String(params.limit));
      if (params?.offset) query.append('offset', String(params.offset));

      let res: any = null;
      try {
        const endpoint = query.toString() ? `/worklog/list?${query.toString()}` : '/worklog/list';
        res = await fetchWithAuth(endpoint, { method: 'GET' });
      } catch (err: any) {
        // Fallback endpoint /worklogs
        try {
          const endpoint2 = query.toString() ? `/worklogs?${query.toString()}` : '/worklogs';
          res = await fetchWithAuth(endpoint2, { method: 'GET' });
        } catch {
          try {
            const endpoint3 = query.toString() ? `/worklog?${query.toString()}` : '/worklog';
            res = await fetchWithAuth(endpoint3, { method: 'GET' });
          } catch {}
        }
      }

      if (Array.isArray(res)) return res;
      if (res && typeof res === 'object') {
        if (Array.isArray(res.data)) return res.data;
        if (Array.isArray(res.worklogs)) return res.worklogs;
        if (Array.isArray(res.logs)) return res.logs;
        if (Array.isArray(res.items)) return res.items;
        if (res.data && Array.isArray(res.data.worklogs)) return res.data.worklogs;
        if (res.data && Array.isArray(res.data.logs)) return res.data.logs;
      }
      return [];
    } catch (err: any) {
      console.warn('listWorklogs error:', err.message);
      return [];
    }
  },

  getWorklogSummary: async () => {
    return fetchWithAuth('/worklog/summary', { method: 'GET' });
  },

  updateWorklog: async (wlid: number | string, payload: any) => {
    return fetchWithAuth(`/worklog/${wlid}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteWorklog: async (wlid: number | string) => {
    return fetchWithAuth(`/worklog/${wlid}`, { method: 'DELETE' });
  },

  /* =======================================================================
   * 6. 📅 Attendance Management
   * ======================================================================= */
  punchAttendance: async (payload: {
    type: 'check_in' | 'check_out';
    work_mode?: string;
    description?: string;
    cid?: string | number;
    sid?: string | number;
    role?: string;
  }) => {
    const user = await getStoredUser();
    const role = payload.role || user?.role || 'company';
    const cid = payload.cid || user?.cid;
    const sid = payload.sid || (role === 'staff' ? user?.id || user?.sid : undefined);

    return fetchWithAuth('/attendance/punch', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        role,
        cid,
        sid,
      }),
    });
  },

  getTodayAttendance: async (params?: { role?: string; cid?: string | number; sid?: string | number }) => {
    try {
      const user = await getStoredUser();
      const q = new URLSearchParams();
      const role = params?.role || user?.role || 'company';
      q.append('role', role);

      const cid = params?.cid || user?.cid;
      if (cid) q.append('cid', String(cid));

      const sid = params?.sid || (role === 'staff' ? user?.id || user?.sid : undefined);
      if (sid) q.append('sid', String(sid));

      const endpoint = q.toString() ? `/attendance/today?${q.toString()}` : '/attendance/today';
      const data = await fetchWithAuth(endpoint, { method: 'GET' });
      return data;
    } catch (err: any) {
      console.warn('getTodayAttendance error:', err.message);
      return { status: false, today_records: [] };
    }
  },

  listAttendance: async (params?: {
    role?: string;
    cid?: string | number;
    sid?: string | number;
    date?: string;
    startDate?: string;
    endDate?: string;
    start_date?: string;
    end_date?: string;
  }) => {
    try {
      const user = await getStoredUser();
      const q = new URLSearchParams();
      const role = params?.role || user?.role || 'company';
      q.append('role', role);

      const cid = params?.cid || user?.cid;
      if (cid) q.append('cid', String(cid));

      const sid = params?.sid || (role === 'staff' ? user?.id || user?.sid : undefined);
      if (sid) q.append('sid', String(sid));

      if (params?.date) q.append('date', params.date);
      const sDate = params?.startDate || params?.start_date;
      const eDate = params?.endDate || params?.end_date;
      if (sDate) q.append('start_date', sDate);
      if (eDate) q.append('end_date', eDate);

      const endpoint = q.toString() ? `/attendance/list?${q.toString()}` : '/attendance/list';
      const res = await fetchWithAuth(endpoint, { method: 'GET' });
      return Array.isArray(res) ? res : (res?.data || []);
    } catch (err: any) {
      console.warn('listAttendance error:', err.message);
      return [];
    }
  },

  autoCloseAttendance: async (secret?: string) => {
    const headers: Record<string, string> = {};
    if (secret) headers['X-Auto-Close-Secret'] = secret;
    return fetchWithAuth('/attendance/auto-close', {
      method: 'POST',
      headers,
    });
  },

  editStaffAttendance: async (attendanceId: string | number, payload: any) => {
    return fetchWithAuth(`/attendance/staff/${attendanceId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  overrideAttendanceAdmin: async (attendanceId: string | number, payload: any) => {
    return fetchWithAuth(`/attendance/admin/${attendanceId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  /* =======================================================================
   * 7. 📋 Tasks & Task Notes (PR #86)
   * ======================================================================= */
  listTasks: async (params?: {
    status?: string;
    assignee?: string | number;
    assigned_to?: string | number;
    worktype?: string | number;
    wid?: string | number;
    limit?: number;
    offset?: number;
  }) => {
    try {
      const q = new URLSearchParams();
      if (params?.status && params.status.toLowerCase() !== 'all') {
        q.append('status', params.status);
      }
      const assigneeVal = params?.assigned_to !== undefined ? params.assigned_to : params?.assignee;
      if (assigneeVal !== undefined && assigneeVal !== null && String(assigneeVal).toLowerCase() !== 'all') {
        q.append('assigned_to', String(assigneeVal));
      }
      const widVal = params?.wid !== undefined ? params.wid : params?.worktype;
      if (widVal !== undefined && widVal !== null && String(widVal).toLowerCase() !== 'all') {
        q.append('wid', String(widVal));
      }
      if (params?.limit) q.append('limit', String(params.limit));
      if (params?.offset) q.append('offset', String(params.offset));

      const endpoint = q.toString() ? `/tasks?${q.toString()}` : '/tasks';
      const res = await fetchWithAuth(endpoint, { method: 'GET' });
      return Array.isArray(res) ? res : (res?.tasks || res?.data || []);
    } catch (err: any) {
      console.warn('listTasks error:', err.message);
      return [];
    }
  },

  createTask: async (payload: {
    title: string;
    description?: string;
    wid?: number;
    assigned_to?: number;
    priority?: string;
    due_date?: string;
    breakdown?: string;
  }) => {
    return fetchWithAuth('/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getTask: async (taskId: string | number) => {
    return fetchWithAuth(`/tasks/${taskId}`, { method: 'GET' });
  },

  updateTask: async (taskId: string | number, payload: any) => {
    return fetchWithAuth(`/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteTask: async (taskId: string | number) => {
    return fetchWithAuth(`/tasks/${taskId}`, { method: 'DELETE' });
  },

  getTaskAssignees: async () => {
    try {
      const res = await fetchWithAuth('/tasks/assignees', { method: 'GET' });
      return res?.assignees || res?.data || res || [];
    } catch {
      return [];
    }
  },

  getTaskNotes: async (taskId: string | number) => {
    try {
      const res = await fetchWithAuth(`/tasks/${taskId}/notes`, { method: 'GET' });
      return res?.notes || res?.data || [];
    } catch {
      return [];
    }
  },

  addTaskNote: async (taskId: string | number, payload: { note: string }) => {
    return fetchWithAuth(`/tasks/${taskId}/notes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteTaskNote: async (taskId: string | number, noteId: string | number) => {
    return fetchWithAuth(`/tasks/${taskId}/notes/${noteId}`, { method: 'DELETE' });
  },

  /* =======================================================================
   * 8. 📊 Reports & Overview
   * ======================================================================= */
  getWorklogReport: async (params?: {
    start_date?: string;
    end_date?: string;
    sid?: string | number;
    wid?: string | number;
  }) => {
    const q = new URLSearchParams();
    if (params?.start_date) q.append('start_date', params.start_date);
    if (params?.end_date) q.append('end_date', params.end_date);
    if (params?.sid) q.append('sid', String(params.sid));
    if (params?.wid) q.append('wid', String(params.wid));

    return fetchWithAuth(`/reports/worklog?${q.toString()}`, { method: 'GET' });
  },

  getAttendanceReport: async (params?: {
    start_date?: string;
    end_date?: string;
    sid?: string | number;
  }) => {
    const q = new URLSearchParams();
    if (params?.start_date) q.append('start_date', params.start_date);
    if (params?.end_date) q.append('end_date', params.end_date);
    if (params?.sid) q.append('sid', String(params.sid));

    return fetchWithAuth(`/reports/attendance?${q.toString()}`, { method: 'GET' });
  },

  getAdminDashboardOverview: async () => {
    return fetchWithAuth('/admin/dashboard/overview', { method: 'GET' });
  },
};
