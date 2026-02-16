import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControlLabel,
  Checkbox,
  Alert,
  CircularProgress,
  Select,
  MenuItem,
  InputLabel,
  FormControl,
  OutlinedInput,
  Breadcrumbs
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  VpnKey as KeyIcon,
  NavigateNext as NavigateNextIcon
} from '@mui/icons-material';
import { Link } from 'react-router-dom';
import userService from '../../services/userService';
import authService from '../../services/authService';

const UsersPage = ({ user }) => {
  const [users, setUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  const [openDialog, setOpenDialog] = useState(false);
  const [dialogMode, setDialogMode] = useState('create');
  const [selectedUser, setSelectedUser] = useState(null);
  
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    password: '',
    password_confirm: '',
    is_staff: false,
    is_active: true,
    groups: []
  });

  const canManage = authService.canManageUsers();
  const canDelete = authService.isSuperuser();

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [usersData, groupsData] = await Promise.all([
        userService.getAllUsers(),
        userService.getGroups().catch(() => [])
      ]);
      setUsers(usersData);
      setGroups(groupsData);
      setError('');
    } catch (err) {
      setError('Failed to load users: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(''), 4000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  const handleOpenDialog = (mode, targetUser = null) => {
    setDialogMode(mode);
    setSelectedUser(targetUser);
    setError('');
    
    if (mode === 'create') {
      setFormData({
        username: '',
        email: '',
        first_name: '',
        last_name: '',
        password: '',
        password_confirm: '',
        is_staff: false,
        is_active: true,
        groups: []
      });
    } else if (mode === 'edit' && targetUser) {
      setFormData({
        email: targetUser.email || '',
        first_name: targetUser.first_name || '',
        last_name: targetUser.last_name || '',
        is_staff: targetUser.is_staff || false,
        is_active: targetUser.is_active !== false,
        groups: targetUser.groups || []
      });
    } else if (mode === 'password') {
      setFormData({
        password: '',
        password_confirm: ''
      });
    }
    
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setSelectedUser(null);
    setError('');
  };

  const handleSubmit = async () => {
    try {
      setError('');
      
      if (dialogMode === 'create') {
        if (!formData.username) {
          setError('Username is required');
          return;
        }
        if (formData.password !== formData.password_confirm) {
          setError('Passwords do not match');
          return;
        }
        await userService.createUser(formData);
        setSuccess('User created successfully');
      } else if (dialogMode === 'edit') {
        await userService.updateUser(selectedUser.id, formData);
        setSuccess('User updated successfully');
      } else if (dialogMode === 'password') {
        if (formData.password !== formData.password_confirm) {
          setError('Passwords do not match');
          return;
        }
        await userService.changePassword(
          selectedUser.id,
          formData.password,
          formData.password_confirm
        );
        setSuccess('Password changed successfully');
      }
      
      handleCloseDialog();
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (userId, username) => {
    if (!window.confirm(`Are you sure you want to delete user "${username}"?`)) {
      return;
    }
    
    try {
      await userService.deleteUser(userId);
      setSuccess(`User "${username}" deleted successfully`);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!canManage) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">
          You do not have permission to access this page.
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      {/* Breadcrumbs */}
      <Breadcrumbs separator={<NavigateNextIcon fontSize="small" />} sx={{ mb: 2 }}>
        <Link to="/" style={{ textDecoration: 'none', color: 'inherit' }}>
          Dashboard
        </Link>
        <Typography color="text.primary">Administration</Typography>
        <Typography color="text.primary">Users</Typography>
      </Breadcrumbs>

      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Typography variant="h5">User Management</Typography>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => handleOpenDialog('create')}
            >
              Add User
            </Button>
          </Box>

          {error && !openDialog && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
              <CircularProgress />
            </Box>
          ) : (
            <TableContainer component={Paper} variant="outlined">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Username</TableCell>
                    <TableCell>Email</TableCell>
                    <TableCell>Name</TableCell>
                    <TableCell>Roles</TableCell>
                    <TableCell>Role Level</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <Typography variant="body2" fontWeight={500}>{u.username}</Typography>
                      </TableCell>
                      <TableCell>{u.email || '-'}</TableCell>
                      <TableCell>{`${u.first_name || ''} ${u.last_name || ''}`.trim() || '-'}</TableCell>
                      <TableCell>
                        {u.groups && u.groups.length > 0 ? (
                          u.groups.map((g, idx) => (
                            <Chip key={idx} label={g} size="small" sx={{ mr: 0.5, mb: 0.5 }} />
                          ))
                        ) : (
                          <Typography variant="caption" color="text.secondary">No roles</Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        {u.is_superuser ? (
                          <Chip label="Superuser" color="error" size="small" />
                        ) : u.is_staff ? (
                          <Chip label="Admin" color="warning" size="small" />
                        ) : (
                          <Chip label="User" color="default" size="small" />
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={u.is_active ? 'Active' : 'Inactive'}
                          color={u.is_active ? 'success' : 'default'}
                          size="small"
                        />
                      </TableCell>
                      <TableCell align="right">
                        <IconButton
                          size="small"
                          onClick={() => handleOpenDialog('edit', u)}
                          disabled={u.id === user?.id && u.is_superuser}
                          title="Edit user"
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={() => handleOpenDialog('password', u)}
                          title="Change password"
                        >
                          <KeyIcon fontSize="small" />
                        </IconButton>
                        {canDelete && u.id !== user?.id && (
                          <IconButton
                            size="small"
                            onClick={() => handleDelete(u.id, u.username)}
                            color="error"
                            title="Delete user"
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {users.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} align="center">
                        <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                          No users found
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit/Password Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {dialogMode === 'create' ? 'Create New User' :
           dialogMode === 'edit' ? `Edit User: ${selectedUser?.username}` :
           `Change Password: ${selectedUser?.username}`}
        </DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 2, mt: 1 }}>{error}</Alert>}
          
          {dialogMode === 'create' && (
            <>
              <TextField
                fullWidth label="Username" margin="normal"
                value={formData.username}
                onChange={(e) => setFormData({...formData, username: e.target.value})}
                required autoFocus
              />
              <TextField
                fullWidth label="Email" type="email" margin="normal"
                value={formData.email}
                onChange={(e) => setFormData({...formData, email: e.target.value})}
              />
              <TextField
                fullWidth label="First Name" margin="normal"
                value={formData.first_name}
                onChange={(e) => setFormData({...formData, first_name: e.target.value})}
              />
              <TextField
                fullWidth label="Last Name" margin="normal"
                value={formData.last_name}
                onChange={(e) => setFormData({...formData, last_name: e.target.value})}
              />
              <TextField
                fullWidth label="Password" type="password" margin="normal"
                value={formData.password}
                onChange={(e) => setFormData({...formData, password: e.target.value})}
                required
              />
              <TextField
                fullWidth label="Confirm Password" type="password" margin="normal"
                value={formData.password_confirm}
                onChange={(e) => setFormData({...formData, password_confirm: e.target.value})}
                required
              />
              <FormControl fullWidth margin="normal">
                <InputLabel>Roles</InputLabel>
                <Select
                  multiple
                  value={formData.groups}
                  onChange={(e) => setFormData({...formData, groups: e.target.value})}
                  input={<OutlinedInput label="Roles" />}
                  renderValue={(selected) => (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {selected.map((value) => (
                        <Chip key={value} label={value} size="small" />
                      ))}
                    </Box>
                  )}
                >
                  {groups.map((group) => (
                    <MenuItem key={group.id} value={group.name}>
                      {group.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControlLabel
                control={
                  <Checkbox checked={formData.is_staff}
                    onChange={(e) => setFormData({...formData, is_staff: e.target.checked})}
                  />
                }
                label="Admin / Staff"
              />
              <FormControlLabel
                control={
                  <Checkbox checked={formData.is_active}
                    onChange={(e) => setFormData({...formData, is_active: e.target.checked})}
                  />
                }
                label="Active"
              />
            </>
          )}

          {dialogMode === 'edit' && (
            <>
              <TextField
                fullWidth label="Email" type="email" margin="normal"
                value={formData.email}
                onChange={(e) => setFormData({...formData, email: e.target.value})}
              />
              <TextField
                fullWidth label="First Name" margin="normal"
                value={formData.first_name}
                onChange={(e) => setFormData({...formData, first_name: e.target.value})}
              />
              <TextField
                fullWidth label="Last Name" margin="normal"
                value={formData.last_name}
                onChange={(e) => setFormData({...formData, last_name: e.target.value})}
              />
              <FormControl fullWidth margin="normal">
                <InputLabel>Roles</InputLabel>
                <Select
                  multiple
                  value={formData.groups}
                  onChange={(e) => setFormData({...formData, groups: e.target.value})}
                  input={<OutlinedInput label="Roles" />}
                  renderValue={(selected) => (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {selected.map((value) => (
                        <Chip key={value} label={value} size="small" />
                      ))}
                    </Box>
                  )}
                >
                  {groups.map((group) => (
                    <MenuItem key={group.id} value={group.name}>
                      {group.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControlLabel
                control={
                  <Checkbox checked={formData.is_staff}
                    onChange={(e) => setFormData({...formData, is_staff: e.target.checked})}
                  />
                }
                label="Admin / Staff"
              />
              <FormControlLabel
                control={
                  <Checkbox checked={formData.is_active}
                    onChange={(e) => setFormData({...formData, is_active: e.target.checked})}
                  />
                }
                label="Active"
              />
            </>
          )}

          {dialogMode === 'password' && (
            <>
              <TextField
                fullWidth label="New Password" type="password" margin="normal"
                value={formData.password}
                onChange={(e) => setFormData({...formData, password: e.target.value})}
                required autoFocus
              />
              <TextField
                fullWidth label="Confirm Password" type="password" margin="normal"
                value={formData.password_confirm}
                onChange={(e) => setFormData({...formData, password_confirm: e.target.value})}
                required
              />
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            {dialogMode === 'create' ? 'Create' : dialogMode === 'edit' ? 'Save' : 'Change Password'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default UsersPage;
