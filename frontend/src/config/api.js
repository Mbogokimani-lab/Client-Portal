// API Configuration
const config = {
    // Production API URL
    API_BASE_URL: 'https://clientportalproduction.up.railway.app',

    // Development API URL (uncomment for local development)
    // API_BASE_URL: 'http://localhost:5000',

    // API endpoints
    ENDPOINTS: {
        AUTH: {
            LOGIN: '/api/auth/login',
            REGISTER: '/api/auth/register',
            ME: '/api/auth/me',
            PROFILE: '/api/auth/profile',
            CHANGE_PASSWORD: '/api/auth/change-password',
            FORGOT_PASSWORD: '/api/auth/forgot-password',
            RESET_PASSWORD: '/api/auth/reset-password',
            REFRESH: '/api/auth/refresh'
        },
        USERS: {
            LIST: '/api/users',
            CLIENTS: '/api/users/clients',
            CREATE: '/api/users',
            UPDATE: (id) => `/api/users/${id}`,
            DELETE: (id) => `/api/users/${id}`,
            PASSWORD: (id) => `/api/users/${id}/password`,
            STATUS: (id) => `/api/users/${id}`
        },
        PROJECTS: {
            LIST: '/api/projects',
            CREATE: '/api/projects',
            UPDATE: (id) => `/api/projects/${id}`,
            DELETE: (id) => `/api/projects/${id}`,
            DETAIL: (id) => `/api/projects/${id}`,
            COMMENTS: (id) => `/api/projects/${id}/comments`
        },
        INVOICES: {
            LIST: '/api/invoices',
            CREATE: '/api/invoices',
            UPDATE: (id) => `/api/invoices/${id}`,
            DELETE: (id) => `/api/invoices/${id}`,
            SEND: (id) => `/api/invoices/${id}/send`,
            MARK_PAID: (id) => `/api/invoices/${id}/mark-paid`,
            DOWNLOAD: (id) => `/api/invoices/${id}/download`
        },
        FILES: {
            LIST: '/api/files/',
            UPLOAD: '/api/files/',
            DELETE: (id) => `/api/files/${id}`,
            DOWNLOAD: (id) => `/api/files/${id}/download`
        },
        DASHBOARD: '/api/dashboard',
        STATISTICS: {
            OVERVIEW: '/api/statistics/overview',
            REVENUE: '/api/statistics/revenue',
            PROJECTS: '/api/statistics/projects',
            ACTIVITY: '/api/statistics/activity'
        }
    }
};

export default config;
