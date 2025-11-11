from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .views import (
    RegisterView,
    profile_view,
    UserListView,
    UserDetailView,
    RouteListCreateView,
    RouteDetailView
)

urlpatterns = [
    path('api/auth/register/', RegisterView.as_view(), name='register'),
    path('api/auth/login/', TokenObtainPairView.as_view(), name='login'),
    path('api/auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('api/auth/profile/', profile_view, name='profile'),

    path('api/users/', UserListView.as_view(), name='user-list'),
    path('api/users/<int:pk>/', UserDetailView.as_view(), name='user-detail'),

    path('api/routes/', RouteListCreateView.as_view(), name='route-list-create'),
    path('api/routes/<int:pk>/', RouteDetailView.as_view(), name='route-detail'),
]
