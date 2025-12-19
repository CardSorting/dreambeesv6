import { getAuth } from 'firebase/auth';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api/v1';

export interface ApiResponse<T = any> {
    success: boolean;
    data?: T;
    error?: string;
    status: number;
}

class ApiError extends Error {
    status: number;
    details?: any;

    constructor(message: string, status: number, details?: any) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.details = details;
    }
}

async function getAuthToken(): Promise<string | null> {
    const auth = getAuth();
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = await getAuthToken();

    // Normalize endpoint (ensure it doesn't start with / if we join it)
    const url = endpoint.startsWith('http')
        ? endpoint
        : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

    const headers = new Headers(options.headers);
    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(url, {
        ...options,
        headers,
    });

    if (response.status === 204) {
        return {} as T;
    }

    const contentType = response.headers.get('content-type');
    const isJson = contentType && contentType.includes('application/json');
    const data = isJson ? await response.json() : await response.text();

    if (!response.ok) {
        const errorMessage = (isJson && (data.message || data.error)) || `Request failed with status ${response.status}`;
        throw new ApiError(errorMessage, response.status, data);
    }

    // Handle standardized backend response { success: true, data: ... }
    if (isJson && data && typeof data === 'object' && 'success' in data) {
        if (data.success === true && 'data' in data) {
            return data.data as T;
        }
        if (data.success === false) {
            const errorMessage = data.message || data.error || 'Request failed';
            throw new ApiError(errorMessage, response.status, data);
        }
    }

    return data as T;
}

export const api = {
    get: <T>(endpoint: string, options?: RequestInit) =>
        request<T>(endpoint, { ...options, method: 'GET' }),

    post: <T>(endpoint: string, body?: any, options?: RequestInit) =>
        request<T>(endpoint, {
            ...options,
            method: 'POST',
            body: body instanceof FormData ? body : JSON.stringify(body)
        }),

    patch: <T>(endpoint: string, body?: any, options?: RequestInit) =>
        request<T>(endpoint, {
            ...options,
            method: 'PATCH',
            body: body instanceof FormData ? body : JSON.stringify(body)
        }),

    delete: <T>(endpoint: string, options?: RequestInit) =>
        request<T>(endpoint, { ...options, method: 'DELETE' }),

    upload: <T>(endpoint: string, file: File, fieldName: string = 'file', additionalData: Record<string, string> = {}) => {
        const formData = new FormData();
        formData.append(fieldName, file);
        Object.entries(additionalData).forEach(([key, value]) => {
            formData.append(key, value);
        });

        return request<T>(endpoint, {
            method: 'POST',
            body: formData,
            // Headers will be set automatically for FormData
        });
    }
};
