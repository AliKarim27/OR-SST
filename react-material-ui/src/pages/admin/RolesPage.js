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
  Alert,
  CircularProgress,
  Breadcrumbs,
  Checkbox,
  FormControlLabel,
  FormGroup,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Tooltip
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  ExpandMore as ExpandMoreIcon,
  NavigateNext as NavigateNextIcon,
  Security as SecurityIcon
} from '@mui/icons-material';
import { Link } from 'react-router-dom';
import userService from '../../services/userService';
import authService from '../../services/authService';

const RolesPage = ({ user }) => {
  const [groups, setGroups] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  const [openDialog, setOpenDialog] = useState(false);
  const [dialogMode, setDialogMode] = useState('create');
  const [selectedGroup, setSelectedGroup] = useState(null);
  
  const [formData, setFormData] = useState({
    name: '',
    permissions: []
  });

  const canManage = authService.isSuperuser();

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [groupsData, permsData] = await Promise.all([
        userService.getGroups(),
        userService.getPermissions().catch(() => [])
      ]);
      setGroups(groupsData);
      setPermissions(permsData);
      setError('');
    } catch (err) {
      setError('Failed to load roles: ' + err.message);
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

  // Group permissions by app_label for display
  const groupedPermissions = permissions.reduce((acc, perm) => {
    const label = perm.app_label || 'other';
    if (!acc[label]) acc[label] = [];
    acc[label].push(perm);
    return acc;
  }, {});

  const handleOpenDialog = (mode, group = null) => {
    setDialogMode(mode);
    setSelectedGroup(group);
    setError('');
    
    if (mode === 'create') {
      setFormData({ name: '', permissions: [] });
    } else if (mode === 'edit' && group) {
      // Map group's permission full_codes back to IDs
      const selectedPermIds = permissions
        .filter(p => group.permissions.includes(p.full_code))
        .map(p => p.id);
      setFormData({
        name: group.name,
        permissions: selectedPermIds
      });
    }
    
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setSelectedGroup(null);
    setError('');
  };

  const handlePermissionToggle = (permId) => {
    setFormData(prev => {
      const current = prev.permissions;
      const updated = current.includes(permId)
        ? current.filter(id => id !== permId)
        : [...current, permId];
      return { ...prev, permissions: updated };
    });
  };

  const handleSelectAllInGroup = (appLabel, checked) => {
    const groupPerms = groupedPermissions[appLabel] || [];
    const groupPermIds = groupPerms.map(p => p.id);
    
    setFormData(prev => {
      let updated;
      if (checked) {
        updated = [...new Set([...prev.permissions, ...groupPermIds])];
      } else {
        updated = prev.permissions.filter(id => !groupPermIds.includes(id));
      }
      return { ...prev, permissions: updated };
    });
  };

  const handleSubmit = async () => {
    try {
      setError('');
      
      if (!formData.name.trim()) {
        setError('Role name is required');
        return;
      }

      if (dialogMode === 'create') {
        await userService.createGroup(formData.name, formData.permissions);
        setSuccess(`Role "${formData.name}" created successfully`);
      } else if (dialogMode === 'edit') {
        await userService.updateGroup(selectedGroup.id, formData.name, formData.permissions);
        setSuccess(`Role "${formData.name}" updated successfully`);
      }
      
      handleCloseDialog();
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (groupId, name) => {
    if (!window.confirm(`Are you sure you want to delete role "${name}"? Users in this role will lose the associated permissions.`)) {
      return;
    }
    
    try {
      await userService.deleteGroup(groupId);
      setSuccess(`Role "${name}" deleted successfully`);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Format permission name for display
  const formatPermName = (perm) => {
    return perm.name || perm.codename;
  };

  if (!authService.canManageUsers()) {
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
        <Typography color="text.primary">Roles</Typography>
      </Breadcrumbs>

      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Typography variant="h5">Role Management</Typography>
            {canManage && (
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => handleOpenDialog('create')}
              >
                Add Role
              </Button>
            )}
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
                    <TableCell>Role Name</TableCell>
                    <TableCell>Permissions</TableCell>
                    <TableCell>Users</TableCell>
                    {canManage && <TableCell align="right">Actions</TableCell>}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {groups.map((group) => (
                    <TableRow key={group.id}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <SecurityIcon fontSize="small" color="primary" />
                          <Typography variant="body2" fontWeight={500}>{group.name}</Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        {group.permissions && group.permissions.length > 0 ? (
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, maxWidth: 400 }}>
                            {group.permissions.slice(0, 5).map((perm, idx) => (
                              <Tooltip key={idx} title={perm}>
                                <Chip
                                  label={perm.split('.').pop()}
                                  size="small"
                                  variant="outlined"
                                  sx={{ fontSize: '0.7rem' }}
                                />
                              </Tooltip>
                            ))}
                            {group.permissions.length > 5 && (
                              <Chip
                                label={`+${group.permissions.length - 5} more`}
                                size="small"
                                color="primary"
                                variant="outlined"
                                sx={{ fontSize: '0.7rem' }}
                              />
                            )}
                          </Box>
                        ) : (
                          <Typography variant="caption" color="text.secondary">No permissions</Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip label={`${group.user_count || 0} users`} size="small" />
                      </TableCell>
                      {canManage && (
                        <TableCell align="right">
                          <IconButton
                            size="small"
                            onClick={() => handleOpenDialog('edit', group)}
                            title="Edit role"
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            onClick={() => handleDelete(group.id, group.name)}
                            color="error"
                            title="Delete role"
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                  {groups.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={canManage ? 4 : 3} align="center">
                        <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                          No roles defined. Create a role to assign grouped permissions to users.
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

      {/* Create/Edit Role Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle>
          {dialogMode === 'create' ? 'Create New Role' : `Edit Role: ${selectedGroup?.name}`}
        </DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 2, mt: 1 }}>{error}</Alert>}
          
          <TextField
            fullWidth label="Role Name" margin="normal"
            value={formData.name}
            onChange={(e) => setFormData({...formData, name: e.target.value})}
            required autoFocus
            helperText="A descriptive name for this role (e.g., Operator, Viewer, Trainer)"
          />

          <Typography variant="subtitle1" sx={{ mt: 2, mb: 1, fontWeight: 500 }}>
            Permissions
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Select which permissions users with this role should have.
            Permissions propagate to all users assigned to this role.
          </Typography>

          {Object.entries(groupedPermissions).map(([appLabel, perms]) => {
            const allChecked = perms.every(p => formData.permissions.includes(p.id));
            const someChecked = perms.some(p => formData.permissions.includes(p.id));

            return (
              <Accordion key={appLabel} variant="outlined" sx={{ mb: 1 }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <FormControlLabel
                    onClick={(e) => e.stopPropagation()}
                    control={
                      <Checkbox
                        checked={allChecked}
                        indeterminate={someChecked && !allChecked}
                        onChange={(e) => handleSelectAllInGroup(appLabel, e.target.checked)}
                        size="small"
                      />
                    }
                    label={
                      <Typography variant="subtitle2" sx={{ textTransform: 'capitalize' }}>
                        {appLabel === 'api' ? 'Application' : appLabel} 
                        <Chip label={`${perms.filter(p => formData.permissions.includes(p.id)).length}/${perms.length}`} size="small" sx={{ ml: 1 }} />
                      </Typography>
                    }
                  />
                </AccordionSummary>
                <AccordionDetails>
                  <FormGroup>
                    {perms.map((perm) => (
                      <FormControlLabel
                        key={perm.id}
                        control={
                          <Checkbox
                            checked={formData.permissions.includes(perm.id)}
                            onChange={() => handlePermissionToggle(perm.id)}
                            size="small"
                          />
                        }
                        label={
                          <Box>
                            <Typography variant="body2">{formatPermName(perm)}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              {perm.full_code}
                            </Typography>
                          </Box>
                        }
                      />
                    ))}
                  </FormGroup>
                </AccordionDetails>
              </Accordion>
            );
          })}

          {permissions.length === 0 && (
            <Alert severity="info" sx={{ mt: 1 }}>
              No permissions available. Run migrations to create default permissions.
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            {dialogMode === 'create' ? 'Create Role' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default RolesPage;
