import axios from 'axios';

const USE_MOCK_DATA = false; 

const getBackendBaseURL = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL;
  }
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      return 'https://98.130.85.117.sslip.io';
    }
    return `http://${hostname}:8000`;
  }
  return 'https://98.130.85.117.sslip.io';
};

const apiClient = axios.create({
  baseURL: getBackendBaseURL(),
  timeout: 5000,
  withCredentials: true,
  xsrfCookieName: 'csrftoken',
  xsrfHeaderName: 'X-CSRFToken',
  headers: {
    'Content-Type': 'application/json',
  }
});

let cachedCsrfToken = null;

apiClient.interceptors.request.use(async (config) => {
  const method = config.method?.toLowerCase();
  if (['post', 'put', 'delete', 'patch'].includes(method)) {
    const match = document.cookie.match(/csrftoken=([^;]+)/);
    let csrfToken = match ? match[1] : cachedCsrfToken;

    if (!csrfToken) {
      try {
        const baseUrl = config.baseURL || getBackendBaseURL();
        const csrfUrl = `${baseUrl.replace(/\/$/, '')}/api/csrf/`;
        const res = await axios.get(csrfUrl, { withCredentials: true });
        if (res.data && res.data.csrfToken) {
          cachedCsrfToken = res.data.csrfToken;
          csrfToken = cachedCsrfToken;
        }
      } catch (err) {
        console.error('Failed to pre-fetch CSRF token:', err);
      }
    }

    if (csrfToken) {
      config.headers['X-CSRFToken'] = csrfToken;
    }
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

const delay = (ms = 300) => new Promise(resolve => setTimeout(resolve, ms));


let mockProfile = {
  first_name: 'John',
  last_name: 'Doe',
  email: 'john.doe@example.com',
  preferred_currency: 'USD',
  email_notifications_enabled: true
};

let mockCategories = [
  { id: 1, name: 'Salary', type: 'income' },
  { id: 2, name: 'Freelance', type: 'income' },
  { id: 3, name: 'Groceries', type: 'expense' },
  { id: 4, name: 'Rent', type: 'expense' },
  { id: 5, name: 'Utilities', type: 'expense' },
  { id: 6, name: 'Dining Out', type: 'expense' }
];

let mockTransactions = [
  {
    id: 1,
    date: '2026-07-15',
    amount: 5000.00,
    amount_in_usd: 5000.00,
    description: 'Monthly Salary Paycheck',
    type: 'income',
    currency: 'USD',
    category: { id: 1, name: 'Salary', type: 'income' },
    receipt: null,
    created_at: '2026-07-15T09:00:00Z'
  },
  {
    id: 2,
    date: '2026-07-16',
    amount: 350.00,
    amount_in_usd: 350.00,
    description: 'Weekly grocery run',
    type: 'expense',
    currency: 'USD',
    category: { id: 3, name: 'Groceries', type: 'expense' },
    receipt: null,
    created_at: '2026-07-16T15:30:00Z'
  },
  {
    id: 3,
    date: '2026-07-18',
    amount: 1200.00,
    amount_in_usd: 1200.00,
    description: 'July rent payment',
    type: 'expense',
    currency: 'USD',
    category: { id: 4, name: 'Rent', type: 'expense' },
    receipt: null,
    created_at: '2026-07-18T10:00:00Z'
  },
  {
    id: 4,
    date: '2026-07-19',
    amount: 150.00,
    amount_in_usd: 150.00,
    description: 'Electric & Water bills',
    type: 'expense',
    currency: 'USD',
    category: { id: 5, name: 'Utilities', type: 'expense' },
    receipt: null,
    created_at: '2026-07-19T18:45:00Z'
  },
  {
    id: 5,
    date: '2026-07-20',
    amount: 75.00,
    amount_in_usd: 75.00,
    description: 'Dinner with coworkers',
    type: 'expense',
    currency: 'USD',
    category: { id: 6, name: 'Dining Out', type: 'expense' },
    receipt: null,
    created_at: '2026-07-20T20:00:00Z'
  }
];

let mockBudgets = [
  {
    id: 1,
    category: { id: 3, name: 'Groceries', type: 'expense' },
    limit_amount: 400.00,
    currency: 'USD',
    limit_amount_in_usd: 400.00
  },
  {
    id: 2,
    category: { id: 6, name: 'Dining Out', type: 'expense' },
    limit_amount: 100.00,
    currency: 'USD',
    limit_amount_in_usd: 100.00
  }
];

let mockNotifications = [
  {
    id: 1,
    budget: 2,
    notification_type: 'budget_near_limit',
    level: 'warning',
    title: 'Budget Near Limit',
    message: 'You have spent $75.00 of your $100.00 Dining Out budget (75%).',
    is_read: false,
    resolved: false,
    created_at: '2026-07-20T20:05:00Z'
  }
];

const getCurrencySymbol = (code) => {
  const symbols = { USD: '$', INR: '₹', EUR: '€' };
  return symbols[code] || '$';
};

const convertAmount = (amount, from, to) => {
  if (from === to) return amount;
  const ratesToUSD = { USD: 1.0, INR: 0.012, EUR: 1.08 };
  const amountUSD = amount * ratesToUSD[from];
  const ratesFromUSD = { USD: 1.0, INR: 83.33, EUR: 0.92 };
  return amountUSD * ratesFromUSD[to];
};


export const apiService = {
  login: async (username, password) => {
    if (USE_MOCK_DATA) {
      await delay(500);
      if (username === 'admin' || username.includes('@')) {
        return { token: 'mock-jwt-token-12345', user: { username, email: 'admin@example.com' } };
      }
      throw new Error('Invalid credentials');
    } else {
      const response = await apiClient.post('/auth/login/', { username, password });
      if (response.data?.csrfToken) {
        cachedCsrfToken = response.data.csrfToken;
      }
      return response.data;
    }
  },

  googleLogin: async (accessToken) => {
    if (USE_MOCK_DATA) {
      await delay(500);
      return { username: 'google_user', email: 'user@gmail.com' };
    } else {
      const response = await apiClient.post('/auth/google/', { access_token: accessToken });
      if (response.data?.csrfToken) {
        cachedCsrfToken = response.data.csrfToken;
      }
      return response.data;
    }
  },

  register: async (username, email, password) => {
    if (USE_MOCK_DATA) {
      await delay(500);
      return { success: true, message: 'Account created successfully!' };
    } else {
      const response = await apiClient.post('/register/', { username, email, password1: password, password2: password });
      return response.data;
    }
  },

  logout: async () => {
    if (USE_MOCK_DATA) {
      await delay(200);
      return { success: true };
    } else {
      const response = await apiClient.post('/auth/logout/');
      return response.data;
    }
  },

  getDashboard: async (timeWindow = 'current_month') => {
    if (USE_MOCK_DATA) {
      await delay(300);
      const currency = mockProfile.preferred_currency;
      const symbol = getCurrencySymbol(currency);

      let income = 0;
      let expense = 0;
      let categoriesBreakdown = {};

      mockTransactions.forEach(t => {
        const converted = convertAmount(t.amount, t.currency, currency);
        if (t.type === 'income') {
          income += converted;
        } else {
          expense += converted;
          const catName = t.category ? t.category.name : 'Uncategorized';
          categoriesBreakdown[catName] = (categoriesBreakdown[catName] || 0) + converted;
        }
      });

      const category_breakdown = Object.entries(categoriesBreakdown).map(([category_name, total_amount]) => ({
        category_name,
        type: 'expense',
        total_amount: parseFloat(total_amount.toFixed(2))
      }));

      return {
        total_income: parseFloat(income.toFixed(2)),
        total_expense: parseFloat(expense.toFixed(2)),
        savings: parseFloat((income - expense).toFixed(2)),
        category_breakdown,
        chart_labels: category_breakdown.map(c => c.category_name),
        chart_values: category_breakdown.map(c => c.total_amount),
        display_currency: currency,
        display_currency_symbol: symbol
      };
    } else {
      const response = await apiClient.get('/dashboard/', { params: { window: timeWindow } });
      return response.data;
    }
  },

  getTransactions: async () => {
    if (USE_MOCK_DATA) {
      await delay(250);
      const currency = mockProfile.preferred_currency;
      const symbol = getCurrencySymbol(currency);

      const transaction_rows = mockTransactions.map(t => {
        const display_amount = convertAmount(t.amount, t.currency, currency);
        return {
          ...t,
          display_amount: parseFloat(display_amount.toFixed(2)),
          display_currency: currency,
          display_currency_symbol: symbol
        };
      });

      return {
        transactions: mockTransactions,
        transaction_rows,
        display_currency: currency,
        display_currency_symbol: symbol
      };
    } else {
      const response = await apiClient.get('/transactions/');
      return response.data;
    }
  },

  getTransaction: async (id) => {
    if (USE_MOCK_DATA) {
      await delay(150);
      const transaction = mockTransactions.find(t => t.id === parseInt(id));
      if (!transaction) throw new Error('Transaction not found');
      return transaction;
    } else {
      const response = await apiClient.get(`/transactions/${id}/`);
      return response.data;
    }
  },

  createTransaction: async (data) => {
    if (USE_MOCK_DATA) {
      await delay(300);
      const category = mockCategories.find(c => c.id === parseInt(data.category)) || null;
      const newTransaction = {
        id: mockTransactions.length + 1,
        date: data.date,
        amount: parseFloat(data.amount),
        amount_in_usd: convertAmount(parseFloat(data.amount), data.currency, 'USD'),
        description: data.description,
        type: data.type,
        currency: data.currency,
        category,
        receipt: data.receipt ? data.receipt.name : null,
        created_at: new Date().toISOString()
      };
      mockTransactions.unshift(newTransaction);
      return newTransaction;
    } else {
      const formData = new FormData();
      formData.append('date', data.date);
      formData.append('amount', data.amount);
      formData.append('currency', data.currency);
      formData.append('description', data.description || '');
      formData.append('type', data.type);
      if (data.category) {
        formData.append('category', data.category);
      }
      if (data.receipt instanceof File) {
        formData.append('receipt', data.receipt);
      }

      const response = await apiClient.post('/transactions/create/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      return response.data;
    }
  },

  updateTransaction: async (id, data) => {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockTransactions.findIndex(t => t.id === parseInt(id));
      if (index === -1) throw new Error('Transaction not found');
      const category = mockCategories.find(c => c.id === parseInt(data.category)) || null;
      
      mockTransactions[index] = {
        ...mockTransactions[index],
        date: data.date,
        amount: parseFloat(data.amount),
        amount_in_usd: convertAmount(parseFloat(data.amount), data.currency, 'USD'),
        description: data.description,
        type: data.type,
        currency: data.currency,
        category,
        receipt: data.receipt ? data.receipt.name : mockTransactions[index].receipt
      };
      return mockTransactions[index];
    } else {
      const formData = new FormData();
      formData.append('date', data.date);
      formData.append('amount', data.amount);
      formData.append('currency', data.currency);
      formData.append('description', data.description || '');
      formData.append('type', data.type);
      if (data.category) {
        formData.append('category', data.category);
      }
      if (data.receipt instanceof File) {
        formData.append('receipt', data.receipt);
      }

      const response = await apiClient.post(`/transactions/${id}/edit/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      return response.data;
    }
  },

  deleteTransaction: async (id) => {
    if (USE_MOCK_DATA) {
      await delay(200);
      mockTransactions = mockTransactions.filter(t => t.id !== parseInt(id));
      return { success: true };
    } else {
      const response = await apiClient.post(`/transactions/${id}/delete/`);
      return response.data || { success: true };
    }
  },

  importCSV: async (file) => {
    if (USE_MOCK_DATA) {
      await delay(1000);
      return {
        import_result: {
          created_count: 5,
          skipped_count: 1,
          error_rows: [
            { row: 3, reason: 'Invalid type "investment". Must be income or expense.' }
          ],
          import_currency: mockProfile.preferred_currency
        }
      };
    } else {
      const formData = new FormData();
      formData.append('csv_file', file);
      const response = await apiClient.post('/transactions/import/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      return response.data;
    }
  },

  getBudgets: async () => {
    if (USE_MOCK_DATA) {
      await delay(250);
      const currency = mockProfile.preferred_currency;
      const symbol = getCurrencySymbol(currency);

      const budget_status_rows = mockBudgets.map(b => {
        let spentUSD = 0;
        mockTransactions.forEach(t => {
          if (t.type === 'expense' && t.category && t.category.id === b.category.id) {
            spentUSD += t.amount_in_usd;
          }
        });

        const limit_amount_converted = convertAmount(b.limit_amount, b.currency, currency);
        const spent_converted = convertAmount(spentUSD, 'USD', currency);
        const remaining = limit_amount_converted - spent_converted;
        const spent_percentage = limit_amount_converted > 0 ? (spent_converted / limit_amount_converted) * 100 : 0;

        return {
          budget: b,
          limit_amount: parseFloat(limit_amount_converted.toFixed(2)),
          spent: parseFloat(spent_converted.toFixed(2)),
          remaining: parseFloat(remaining.toFixed(2)),
          spent_percentage: parseFloat(spent_percentage.toFixed(1)),
          exceeded: spent_converted > limit_amount_converted,
          near_limit: spent_percentage >= 80 && spent_converted <= limit_amount_converted
        };
      });

      return {
        budgets: mockBudgets,
        budget_status_rows,
        display_currency: currency,
        display_currency_symbol: symbol
      };
    } else {
      const response = await apiClient.get('/budgets/');
      return response.data;
    }
  },

  createBudget: async (data) => {
    if (USE_MOCK_DATA) {
      await delay(300);
      const category = mockCategories.find(c => c.id === parseInt(data.category));
      if (!category) throw new Error('Category not found');
      
      const newBudget = {
        id: mockBudgets.length + 1,
        category,
        limit_amount: parseFloat(data.limit_amount),
        currency: data.currency,
        limit_amount_in_usd: convertAmount(parseFloat(data.limit_amount), data.currency, 'USD')
      };
      mockBudgets.push(newBudget);
      return newBudget;
    } else {
      const response = await apiClient.post('/budgets/create/', data);
      return response.data;
    }
  },

  updateBudget: async (id, data) => {
    if (USE_MOCK_DATA) {
      await delay(300);
      const index = mockBudgets.findIndex(b => b.id === parseInt(id));
      if (index === -1) throw new Error('Budget not found');
      const category = mockCategories.find(c => c.id === parseInt(data.category));

      mockBudgets[index] = {
        ...mockBudgets[index],
        category,
        limit_amount: parseFloat(data.limit_amount),
        currency: data.currency,
        limit_amount_in_usd: convertAmount(parseFloat(data.limit_amount), data.currency, 'USD')
      };
      return mockBudgets[index];
    } else {
      const response = await apiClient.post(`/budgets/${id}/edit/`, data);
      return response.data;
    }
  },

  deleteBudget: async (id) => {
    if (USE_MOCK_DATA) {
      await delay(200);
      mockBudgets = mockBudgets.filter(b => b.id !== parseInt(id));
      return { success: true };
    } else {
      const response = await apiClient.post(`/budgets/${id}/delete/`);
      return response.data || { success: true };
    }
  },

  getMonthlyReport: async () => {
    if (USE_MOCK_DATA) {
      await delay(300);
      const currency = mockProfile.preferred_currency;
      const symbol = getCurrencySymbol(currency);

      const monthly_rows = [
        {
          month: '2026-05',
          total_income: parseFloat(convertAmount(4800, 'USD', currency).toFixed(2)),
          total_expense: parseFloat(convertAmount(1800, 'USD', currency).toFixed(2)),
          net: parseFloat(convertAmount(3000, 'USD', currency).toFixed(2))
        },
        {
          month: '2026-06',
          total_income: parseFloat(convertAmount(5200, 'USD', currency).toFixed(2)),
          total_expense: parseFloat(convertAmount(2100, 'USD', currency).toFixed(2)),
          net: parseFloat(convertAmount(3100, 'USD', currency).toFixed(2))
        },
        {
          month: '2026-07',
          total_income: parseFloat(convertAmount(5000, 'USD', currency).toFixed(2)),
          total_expense: parseFloat(convertAmount(1775, 'USD', currency).toFixed(2)),
          net: parseFloat(convertAmount(3225, 'USD', currency).toFixed(2))
        }
      ];

      return {
        monthly_rows,
        report_labels: ['May 2026', 'Jun 2026', 'Jul 2026'],
        report_income_values: monthly_rows.map(r => r.total_income),
        report_expense_values: monthly_rows.map(r => r.total_expense),
        display_currency: currency,
        display_currency_symbol: symbol
      };
    } else {
      const response = await apiClient.get('/reports/monthly/');
      return response.data;
    }
  },

  getNotifications: async () => {
    if (USE_MOCK_DATA) {
      await delay(200);
      return mockNotifications;
    } else {
      const response = await apiClient.get('/notifications/');
      return response.data;
    }
  },

  markNotificationRead: async (id) => {
    if (USE_MOCK_DATA) {
      await delay(100);
      const notif = mockNotifications.find(n => n.id === parseInt(id));
      if (notif) notif.is_read = true;
      return { success: true };
    } else {
      const response = await apiClient.post('/notifications/', { action: 'mark_one_read', id });
      return response.data;
    }
  },

  markAllNotificationsRead: async () => {
    if (USE_MOCK_DATA) {
      await delay(150);
      mockNotifications.forEach(n => n.is_read = true);
      return { success: true };
    } else {
      const response = await apiClient.post('/notifications/', { action: 'mark_all_read' });
      return response.data;
    }
  },

  clearAllNotifications: async () => {
    if (USE_MOCK_DATA) {
      await delay(150);
      mockNotifications = [];
      return { success: true };
    } else {
      const response = await apiClient.post('/notifications/', { action: 'clear_all' });
      return response.data;
    }
  },

  getSettings: async () => {
    if (USE_MOCK_DATA) {
      await delay(150);
      return mockProfile;
    } else {
      const response = await apiClient.get('/settings/');
      return response.data;
    }
  },

  updateSettings: async (data) => {
    if (USE_MOCK_DATA) {
      await delay(300);
      mockProfile = {
        ...mockProfile,
        first_name: data.first_name,
        last_name: data.last_name,
        email: data.email,
        preferred_currency: data.preferred_currency,
        email_notifications_enabled: data.email_notifications_enabled
      };
      return mockProfile;
    } else {
      const response = await apiClient.post('/settings/', data);
      return response.data;
    }
  },

  getCategories: async () => {
    if (USE_MOCK_DATA) {
      await delay(100);
      return mockCategories;
    } else {
      const response = await apiClient.get('/api/categories/');
      return response.data;
    }
  }
};