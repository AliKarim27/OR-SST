from rest_framework import permissions


class IsAdminUser(permissions.BasePermission):
    """
    Permission class that allows only admin/staff users
    """
    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated and request.user.is_staff


class IsSuperUser(permissions.BasePermission):
    """
    Permission class that allows only superusers
    """
    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated and request.user.is_superuser


class CanManageUsers(permissions.BasePermission):
    """
    Permission class for user management operations
    Only admins and users with specific permission can manage users
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        
        # Superusers and staff can always manage users
        if request.user.is_superuser or request.user.is_staff:
            return True
        
        # Check for specific permission
        return request.user.has_perm('auth.add_user') or request.user.has_perm('auth.change_user')


class CanManageSTTModels(permissions.BasePermission):
    """
    Permission class for STT model management
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        
        # Read operations allowed for all authenticated users
        if request.method in permissions.SAFE_METHODS:
            return True
        
        # Write operations require staff or specific permission
        if request.user.is_staff or request.user.is_superuser:
            return True
        
        return request.user.has_perm('api.change_sttmodel') or request.user.has_perm('api.add_sttmodel')


class CanManageNERModels(permissions.BasePermission):
    """
    Permission class for NER model management
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        
        # Read operations allowed for all authenticated users
        if request.method in permissions.SAFE_METHODS:
            return True
        
        # Write operations require staff or specific permission
        if request.user.is_staff or request.user.is_superuser:
            return True
        
        return request.user.has_perm('api.change_nermodel') or request.user.has_perm('api.add_nermodel')


class CanUploadAudio(permissions.BasePermission):
    """
    Permission class for audio upload operations
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        
        # All authenticated users can upload audio by default
        # You can add more restrictive logic here if needed
        return True


class CanDeleteAudio(permissions.BasePermission):
    """
    Permission class for audio deletion
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        
        # Staff and superusers can delete
        if request.user.is_staff or request.user.is_superuser:
            return True
        
        # Regular users cannot delete audio
        return False


class CanManageTrainingData(permissions.BasePermission):
    """
    Permission class for training data management
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        
        # Read operations allowed for all authenticated users
        if request.method in permissions.SAFE_METHODS:
            return True
        
        # Write operations require staff or superuser
        return request.user.is_staff or request.user.is_superuser


class CanStartTraining(permissions.BasePermission):
    """
    Permission class for starting model training
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        
        # Only staff and superusers can start training
        return request.user.is_staff or request.user.is_superuser


class CanTranscribe(permissions.BasePermission):
    """
    Permission class for transcription operations
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        
        # All authenticated users can transcribe
        return True


class CanExtractEntities(permissions.BasePermission):
    """
    Permission class for entity extraction operations
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        
        # All authenticated users can extract entities
        return True
