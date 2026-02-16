import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000/api';

axios.defaults.withCredentials = true;

const userService = {
  /**
   * Get all users (admin only)
   * @returns {Promise<Array>} Array of users
   */
  getAllUsers: async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/auth/users/`);
      if (response.data.success) {
        return response.data.users;
      }
      return [];
    } catch (error) {
      console.error('Error fetching users:', error);
      throw error;
    }
  },

  /**
   * Get user by ID
   * @param {number} userId
   * @returns {Promise<Object>} User object
   */
  getUser: async (userId) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/auth/users/detail/`, {
        params: { user_id: userId }
      });
      if (response.data.success) {
        return response.data.user;
      }
      return null;
    } catch (error) {
      console.error('Error fetching user:', error);
      throw error;
    }
  },

  /**
   * Create a new user (admin only)
   * @param {Object} userData
   * @returns {Promise<Object>} Created user
   */
  createUser: async (userData) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/users/create/`, userData);
      if (response.data.success) {
        return response.data.user;
      }
      throw new Error(response.data.error || 'Failed to create user');
    } catch (error) {
      if (error.response && error.response.data) {
        throw new Error(error.response.data.error || 'Failed to create user');
      }
      throw error;
    }
  },

  /**
   * Update user (admin only)
   * @param {number} userId
   * @param {Object} userData
   * @returns {Promise<Object>} Updated user
   */
  updateUser: async (userId, userData) => {
    try {
      const response = await axios.put(`${API_BASE_URL}/auth/users/update/`, {
        user_id: userId,
        ...userData
      });
      if (response.data.success) {
        return response.data.user;
      }
      throw new Error(response.data.error || 'Failed to update user');
    } catch (error) {
      if (error.response && error.response.data) {
        throw new Error(error.response.data.error || 'Failed to update user');
      }
      throw error;
    }
  },

  /**
   * Delete user (superuser only)
   * @param {number} userId
   * @returns {Promise<boolean>}
   */
  deleteUser: async (userId) => {
    try {
      const response = await axios.delete(`${API_BASE_URL}/auth/users/delete/`, {
        params: { user_id: userId }
      });
      return response.data.success;
    } catch (error) {
      if (error.response && error.response.data) {
        throw new Error(error.response.data.error || 'Failed to delete user');
      }
      throw error;
    }
  },

  /**
   * Change user password
   * @param {number} userId
   * @param {string} newPassword
   * @param {string} confirmPassword
   * @returns {Promise<boolean>}
   */
  changePassword: async (userId, newPassword, confirmPassword) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/users/change-password/`, {
        user_id: userId,
        new_password: newPassword,
        confirm_password: confirmPassword
      });
      return response.data.success;
    } catch (error) {
      if (error.response && error.response.data) {
        throw new Error(error.response.data.error || 'Failed to change password');
      }
      throw error;
    }
  },

  /**
   * Get all groups
   * @returns {Promise<Array>} Array of groups
   */
  getGroups: async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/auth/groups/`);
      if (response.data.success) {
        return response.data.groups;
      }
      return [];
    } catch (error) {
      console.error('Error fetching groups:', error);
      throw error;
    }
  },

  /**
   * Create a new group/role
   * @param {string} name
   * @param {Array<number>} permissionIds
   * @returns {Promise<Object>} Created group
   */
  createGroup: async (name, permissionIds = []) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/groups/create/`, {
        name,
        permissions: permissionIds
      });
      if (response.data.success) {
        return response.data.group;
      }
      throw new Error(response.data.error || 'Failed to create group');
    } catch (error) {
      if (error.response && error.response.data) {
        throw new Error(error.response.data.error || 'Failed to create group');
      }
      throw error;
    }
  },

  /**
   * Update a group/role
   * @param {number} groupId
   * @param {string} name
   * @param {Array<number>} permissionIds
   * @returns {Promise<Object>} Updated group
   */
  updateGroup: async (groupId, name, permissionIds) => {
    try {
      const payload = { group_id: groupId };
      if (name !== undefined) payload.name = name;
      if (permissionIds !== undefined) payload.permissions = permissionIds;

      const response = await axios.put(`${API_BASE_URL}/auth/groups/update/`, payload);
      if (response.data.success) {
        return response.data.group;
      }
      throw new Error(response.data.error || 'Failed to update group');
    } catch (error) {
      if (error.response && error.response.data) {
        throw new Error(error.response.data.error || 'Failed to update group');
      }
      throw error;
    }
  },

  /**
   * Delete a group/role
   * @param {number} groupId
   * @returns {Promise<boolean>}
   */
  deleteGroup: async (groupId) => {
    try {
      const response = await axios.delete(`${API_BASE_URL}/auth/groups/delete/`, {
        params: { group_id: groupId }
      });
      return response.data.success;
    } catch (error) {
      if (error.response && error.response.data) {
        throw new Error(error.response.data.error || 'Failed to delete group');
      }
      throw error;
    }
  },

  /**
   * Get all permissions
   * @returns {Promise<Array>} Array of permissions
   */
  getPermissions: async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/auth/permissions/`);
      if (response.data.success) {
        return response.data.permissions;
      }
      return [];
    } catch (error) {
      console.error('Error fetching permissions:', error);
      throw error;
    }
  }
};

export default userService;
