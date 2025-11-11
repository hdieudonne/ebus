from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from .models import CustomUser, Route

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])

    class Meta:
        model = CustomUser
        fields = ['id', 'username', 'email', 'phone', 'address', 'role', 'password']

    def create(self, validated_data):
        user = CustomUser.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email'),
            phone=validated_data.get('phone'),
            address=validated_data.get('address'),
            role=validated_data.get('role', 'user'),
            password=validated_data['password']
        )
        return user


class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomUser
        fields = ['id', 'username', 'email', 'phone', 'address', 'role']


class RouteSerializer(serializers.ModelSerializer):
    driver_username = serializers.CharField(source='driver.username', read_only=True)

    class Meta:
        model = Route
        fields = ['id', 'origin', 'destination', 'via', 'plate_number',
                  'latitude', 'longitude', 'driver', 'driver_username', 'date', 'created_at']
        read_only_fields = ['driver', 'driver_username', 'date', 'created_at']

    def create(self, validated_data):
        user = self.context['request'].user
        validated_data['driver'] = user
        return super().create(validated_data)
