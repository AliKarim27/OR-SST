from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User, Group, Permission
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from rest_framework.decorators import api_view, permission_classes, authentication_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework import status

from .serializers import (
    UserSerializer, 
    UserCreateSerializer, 
    UserUpdateSerializer,
    GroupSerializer,
    PermissionSerializer
)
from .permissions import IsAdminUser, IsSuperUser, CanManageUsers

import json


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def login_view(request):
    """
    Login endpoint - authenticate user and create session
    Requires: username, password
    """
    try:
        data = request.data
        username = data.get('username')
        password = data.get('password')
        
        if not username or not password:
            return JsonResponse({
                'success': False,
                'error': 'Username and password are required'
            }, status=400)
        
        user = authenticate(request, username=username, password=password)
        
        if user is not None:
            if user.is_active:
                login(request, user)
                serializer = UserSerializer(user)
                return JsonResponse({
                    'success': True,
                    'message': 'Login successful',
                    'user': serializer.data
                })
            else:
                return JsonResponse({
                    'success': False,
                    'error': 'Account is disabled'
                }, status=403)
        else:
            return JsonResponse({
                'success': False,
                'error': 'Invalid credentials'
            }, status=401)
    

    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    """
    Logout endpoint - destroy user session
    """
    try:
        logout(request)
        return JsonResponse({
            'success': True,
            'message': 'Logout successful'
        })
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def current_user(request):
    """
    Get current authenticated user info
    """
    try:
        serializer = UserSerializer(request.user)
        return JsonResponse({
            'success': True,
            'user': serializer.data
        })
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['GET'])
@permission_classes([CanManageUsers])
def list_users(request):
    """
    List all users (admin only)
    """
    try:
        users = User.objects.all().order_by('-date_joined')
        serializer = UserSerializer(users, many=True)
        return JsonResponse({
            'success': True,
            'users': serializer.data,
            'total': users.count()
        })
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['POST'])
@permission_classes([CanManageUsers])
def create_user(request):
    """
    Create a new user (admin only)
    """
    try:
        data = request.data
        serializer = UserCreateSerializer(data=data)
        
        if serializer.is_valid():
            user = serializer.save()
            user_serializer = UserSerializer(user)
            return JsonResponse({
                'success': True,
                'message': 'User created successfully',
                'user': user_serializer.data
            }, status=201)
        else:
            return JsonResponse({
                'success': False,
                'errors': serializer.errors
            }, status=400)
    
    except json.JSONDecodeError:
        return JsonResponse({
            'success': False,
            'error': 'Invalid JSON'
        }, status=400)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['GET'])
@permission_classes([CanManageUsers])
def get_user(request):
    """
    Get user details by ID (admin only)
    Query param: user_id
    """
    try:
        user_id = request.GET.get('user_id')
        if not user_id:
            return JsonResponse({
                'success': False,
                'error': 'user_id is required'
            }, status=400)
        
        user = User.objects.get(pk=user_id)
        serializer = UserSerializer(user)
        return JsonResponse({
            'success': True,
            'user': serializer.data
        })
    
    except User.DoesNotExist:
        return JsonResponse({
            'success': False,
            'error': 'User not found'
        }, status=404)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['PUT', 'PATCH'])
@permission_classes([CanManageUsers])
def update_user(request):
    """
    Update user details (admin only)
    Requires: user_id in body
    """
    try:
        data = request.data
        user_id = data.get('user_id')
        
        if not user_id:
            return JsonResponse({
                'success': False,
                'error': 'user_id is required'
            }, status=400)
        
        user = User.objects.get(pk=user_id)
        serializer = UserUpdateSerializer(user, data=data, partial=True)
        
        if serializer.is_valid():
            serializer.save()
            user_serializer = UserSerializer(user)
            return JsonResponse({
                'success': True,
                'message': 'User updated successfully',
                'user': user_serializer.data
            })
        else:
            return JsonResponse({
                'success': False,
                'errors': serializer.errors
            }, status=400)
    
    except User.DoesNotExist:
        return JsonResponse({
            'success': False,
            'error': 'User not found'
        }, status=404)
    except json.JSONDecodeError:
        return JsonResponse({
            'success': False,
            'error': 'Invalid JSON'
        }, status=400)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['DELETE'])
@permission_classes([IsSuperUser])
def delete_user(request):
    """
    Delete a user (superuser only)
    Query param: user_id
    """
    try:
        user_id = request.GET.get('user_id')
        if not user_id:
            return JsonResponse({
                'success': False,
                'error': 'user_id is required'
            }, status=400)
        
        user = User.objects.get(pk=user_id)
        
        # Prevent deletion of superusers by non-superusers
        if user.is_superuser and not request.user.is_superuser:
            return JsonResponse({
                'success': False,
                'error': 'Cannot delete superuser'
            }, status=403)
        
        # Prevent self-deletion
        if user.id == request.user.id:
            return JsonResponse({
                'success': False,
                'error': 'Cannot delete your own account'
            }, status=400)
        
        username = user.username
        user.delete()
        
        return JsonResponse({
            'success': True,
            'message': f'User {username} deleted successfully'
        })
    
    except User.DoesNotExist:
        return JsonResponse({
            'success': False,
            'error': 'User not found'
        }, status=404)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def list_groups(request):
    """
    List all groups with permissions (admin only)
    """
    try:
        groups = Group.objects.all()
        serializer = GroupSerializer(groups, many=True)
        return JsonResponse({
            'success': True,
            'groups': serializer.data,
            'total': groups.count()
        })
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['POST'])
@permission_classes([IsSuperUser])
def create_group(request):
    """
    Create a new group/role (superuser only)
    Requires: name, permissions (list of permission ids)
    """
    try:
        data = request.data
        name = data.get('name')
        permission_ids = data.get('permissions', [])

        if not name:
            return JsonResponse({
                'success': False,
                'error': 'Group name is required'
            }, status=400)

        if Group.objects.filter(name=name).exists():
            return JsonResponse({
                'success': False,
                'error': f'Group "{name}" already exists'
            }, status=400)

        group = Group.objects.create(name=name)

        if permission_ids:
            permissions_objs = Permission.objects.filter(id__in=permission_ids)
            group.permissions.set(permissions_objs)

        serializer = GroupSerializer(group)
        return JsonResponse({
            'success': True,
            'message': f'Group "{name}" created successfully',
            'group': serializer.data
        }, status=201)

    except json.JSONDecodeError:
        return JsonResponse({
            'success': False,
            'error': 'Invalid JSON'
        }, status=400)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['PUT', 'PATCH'])
@permission_classes([IsSuperUser])
def update_group(request):
    """
    Update a group/role (superuser only)
    Requires: group_id in body
    Optional: name, permissions (list of permission ids)
    """
    try:
        data = request.data
        group_id = data.get('group_id')

        if not group_id:
            return JsonResponse({
                'success': False,
                'error': 'group_id is required'
            }, status=400)

        group = Group.objects.get(pk=group_id)

        new_name = data.get('name')
        if new_name and new_name != group.name:
            if Group.objects.filter(name=new_name).exclude(pk=group_id).exists():
                return JsonResponse({
                    'success': False,
                    'error': f'Group "{new_name}" already exists'
                }, status=400)
            group.name = new_name
            group.save()

        permission_ids = data.get('permissions')
        if permission_ids is not None:
            permissions_objs = Permission.objects.filter(id__in=permission_ids)
            group.permissions.set(permissions_objs)

        serializer = GroupSerializer(group)
        return JsonResponse({
            'success': True,
            'message': 'Group updated successfully',
            'group': serializer.data
        })

    except Group.DoesNotExist:
        return JsonResponse({
            'success': False,
            'error': 'Group not found'
        }, status=404)
    except json.JSONDecodeError:
        return JsonResponse({
            'success': False,
            'error': 'Invalid JSON'
        }, status=400)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['DELETE'])
@permission_classes([IsSuperUser])
def delete_group(request):
    """
    Delete a group/role (superuser only)
    Query param: group_id
    """
    try:
        group_id = request.GET.get('group_id')
        if not group_id:
            return JsonResponse({
                'success': False,
                'error': 'group_id is required'
            }, status=400)

        group = Group.objects.get(pk=group_id)
        name = group.name
        group.delete()

        return JsonResponse({
            'success': True,
            'message': f'Group "{name}" deleted successfully'
        })

    except Group.DoesNotExist:
        return JsonResponse({
            'success': False,
            'error': 'Group not found'
        }, status=404)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def list_permissions(request):
    """
    List all available permissions (admin only)
    """
    try:
        # Filter to relevant permissions (api app and auth)
        permissions = Permission.objects.filter(
            content_type__app_label__in=['api', 'auth']
        ).select_related('content_type')
        
        perms_list = [{
            'id': perm.id,
            'name': perm.name,
            'codename': perm.codename,
            'app_label': perm.content_type.app_label,
            'full_code': f"{perm.content_type.app_label}.{perm.codename}"
        } for perm in permissions]
        
        return JsonResponse({
            'success': True,
            'permissions': perms_list,
            'total': len(perms_list)
        })
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@api_view(['POST'])
@permission_classes([CanManageUsers])
def change_password(request):
    """
    Change user password (admin can change any user, user can change own)
    Requires: user_id, new_password, confirm_password
    """
    try:
        data = request.data
        user_id = data.get('user_id')
        new_password = data.get('new_password')
        confirm_password = data.get('confirm_password')
        
        if not all([user_id, new_password, confirm_password]):
            return JsonResponse({
                'success': False,
                'error': 'user_id, new_password, and confirm_password are required'
            }, status=400)
        
        if new_password != confirm_password:
            return JsonResponse({
                'success': False,
                'error': 'Passwords do not match'
            }, status=400)
        
        user = User.objects.get(pk=user_id)
        
        # Users can only change their own password unless they're admin
        if user.id != request.user.id and not (request.user.is_staff or request.user.is_superuser):
            return JsonResponse({
                'success': False,
                'error': 'Permission denied'
            }, status=403)
        
        user.set_password(new_password)
        user.save()
        
        return JsonResponse({
            'success': True,
            'message': 'Password changed successfully'
        })
    
    except User.DoesNotExist:
        return JsonResponse({
            'success': False,
            'error': 'User not found'
        }, status=404)
    except json.JSONDecodeError:
        return JsonResponse({
            'success': False,
            'error': 'Invalid JSON'
        }, status=400)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)
 