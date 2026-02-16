import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000/api';

// Configure axios to send cookies and CSRF token
axios.defaults.withCredentials = true;
axios.defaults.xsrfCookieName = 'csrftoken';
axios.defaults.xsrfHeaderName = 'X-CSRFToken';

const authService = {
  /**
   * Login user
   * @param {string} username
   * @param {string} password
   * @returns {Promise<Object>} User object
   */
  login: async (username, password) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/login/`, {
        username,
        password
      });

      if (response.data.success) {
        // Store user data in localStorage
        localStorage.setItem('user', JSON.stringify(response.data.user));
        return response.data.user;
      } else {
        throw new Error(response.data.error || 'Login failed');
      }
    } catch (error) {
      if (error.response) {
        throw new Error(error.response.data.error || 'Login failed');
      }
      throw error;
    }
  },

  /**
   * Logout user
   */
  logout: async () => {
    try {
      await axios.post(`${API_BASE_URL}/auth/logout/`);
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Clear local storage regardless of API call result
      localStorage.removeItem('user');
    }
  },

  /**
   * Get current user from API
   * @returns {Promise<Object>} User object
   */
  getCurrentUser: async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/auth/current-user/`);
      if (response.data.success) {
        // Update localStorage with fresh data
        localStorage.setItem('user', JSON.stringify(response.data.user));
        return response.data.user;
      }
      return null;
    } catch (error) {
      // If unauthorized, clear localStorage
      if (error.response && error.response.status === 401) {
        localStorage.removeItem('user');
      }
      return null;
    }
  },

  /**
   * Get user from localStorage
   * @returns {Object|null} User object or null
   */
  getStoredUser: () => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        return JSON.parse(userStr);
      } catch (error) {
        console.error('Error parsing user data:', error);
        localStorage.removeItem('user');
        return null;
      }
    }
    return null;
  },

  /**
   * Check if user is authenticated
   * @returns {boolean}
   */
  isAuthenticated: () => {
    return !!localStorage.getItem('user');
  },

  /**
   * Check if user is staff
   * @returns {boolean}
   */
  isStaff: () => {
    const user = authService.getStoredUser();
    return user ? user.is_staff : false;
  },

  /**
   * Check if user is superuser
   * @returns {boolean}
   */
  isSuperuser: () => {
    const user = authService.getStoredUser();
    return user ? user.is_superuser : false;
  },

  /**
   * Check if user has specific permission
   * @param {string} permission - Permission string (e.g., 'api.change_sttmodel')
   * @returns {boolean}
   */
  hasPermission: (permission) => {
    const user = authService.getStoredUser();
    if (!user) return false;
    
    // Superusers have all permissions
    if (user.is_superuser) return true;
    
    // Check if user has the specific permission
    return user.permissions && user.permissions.includes(permission);
  },

  /**
   * Check if user can manage users
   * @returns {boolean}
   */
  canManageUsers: () => {
    const user = authService.getStoredUser();
    if (!user) return false;
    return user.is_staff || user.is_superuser;
  },

  /**
   * Check if user can manage STT models
   * @returns {boolean}
   */
  canManageSTTModels: () => {
    const user = authService.getStoredUser();
    if (!user) return false;
    return user.is_staff || user.is_superuser || 
           authService.hasPermission('api.change_sttmodel') ||
           authService.hasPermission('api.add_sttmodel');
  },

  /**
   * Check if user can manage NER models
   * @returns {boolean}
   */
  canManageNERModels: () => {
    const user = authService.getStoredUser();
    if (!user) return false;
    return user.is_staff || user.is_superuser ||
           authService.hasPermission('api.change_nermodel') ||
           authService.hasPermission('api.add_nermodel');
  },

  /**
   * Check if user can manage training data
   * @returns {boolean}
   */
  canManageTrainingData: () => {
    const user = authService.getStoredUser();
    if (!user) return false;
    return user.is_staff || user.is_superuser;
  },

  /**
   * Check if user can start training
   * @returns {boolean}
   */
  canStartTraining: () => {
    const user = authService.getStoredUser();
    if (!user) return false;
    return user.is_staff || user.is_superuser;
  },

  /**
   * Check if user can delete audio
   * @returns {boolean}
   */
  canDeleteAudio: () => {
    const user = authService.getStoredUser();
    if (!user) return false;
    return user.is_staff || user.is_superuser;
  }
};

export default authService;
