// App.js — eBus Expo connected to Django backend
// ✅ Dependencies:
// npx expo install expo-location react-native-maps
// npx expo install @react-navigation/native @react-navigation/stack @react-navigation/bottom-tabs
// npx expo install react-native-screens react-native-safe-area-context
// npm install axios @react-native-async-storage/async-storage

import React, { useEffect, useState, createContext, useContext, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, Button, FlatList, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';


// ---------------- CONFIG ----------------
const API_BASE ='https://73806d349af0.ngrok-free.app/api';

// ---------------- Axios client ----------------
const api = axios.create({ baseURL: API_BASE, timeout: 10000 });
api.interceptors.request.use(async config => {
  const token = await AsyncStorage.getItem('access');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.headers['Content-Type'] = 'application/json';
  return config;
});

// ---------------- Auth context ----------------
const AuthContext = createContext();
const useAuth = () => useContext(AuthContext);

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [logoutLoading, setLogoutLoading] = useState(false); // ✅ add this

  useEffect(() => {
    (async () => {
      try {
        const u = await AsyncStorage.getItem('user');
        const access = await AsyncStorage.getItem('access');
        if (u && access) setUser(JSON.parse(u));
      } catch (e) {
        console.warn('Auth load error:', e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async ({ username, password }) => {
    try {
      const res = await api.post('/auth/login/', { username, password });
      const { access, refresh } = res.data;
      await AsyncStorage.setItem('access', access);
      await AsyncStorage.setItem('refresh', refresh);
      const profileRes = await api.get('/auth/profile/');
      await AsyncStorage.setItem('user', JSON.stringify(profileRes.data));
      setUser(profileRes.data);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.response?.data || e.message };
    }
  };

  const register = async ({ username, email, password, phone, address, role = 'user' }) => {
    try {
      await api.post('/auth/register/', { username, email, password, phone, address, role });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.response?.data || e.message };
    }
  };

  const logout = async () => {
    if (logoutLoading) return; // ✅ prevent multiple triggers
    setLogoutLoading(true);
    try {
      await AsyncStorage.multiRemove(['access', 'refresh', 'user']);
      setUser(null); // triggers rerender to login screen
    } finally {
      setLogoutLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}


// ---------------- Common Components ----------------
function LoadingScreen() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" />
      <Text>Loading…</Text>
    </View>
  );
}

// ---------------- Auth Screens ----------------
function LoginScreen({ navigation }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();

  const onLogin = async () => {
    if (!username || !password) return Alert.alert('Fill all fields');
    setBusy(true);
    const r = await login({ username, password });
    setBusy(false);
    if (!r.ok) Alert.alert('Login failed', JSON.stringify(r.error));
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>eBus — Login</Text>
      <TextInput placeholder="Username" value={username} onChangeText={setUsername} style={styles.input} autoCapitalize='none' />
      <TextInput placeholder="Password" value={password} onChangeText={setPassword} style={styles.input} secureTextEntry />
      <Button title={busy ? 'Signing in…' : 'Sign in'} onPress={onLogin} disabled={busy} />
      <View style={{ height: 12 }} />
      <Button title="Register" onPress={() => navigation.navigate('Register')} />
    </View>
  );
}

function RegisterScreen({ navigation }) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [role, setRole] = useState('user');
  const { register } = useAuth();

  const onRegister = async () => {
    if (!username || !email || !password || !address) return Alert.alert('Fill all required fields');
    const r = await register({ username, email, password, phone, address, role });
    if (r.ok) { Alert.alert('Success', 'Account created'); navigation.goBack(); }
    else Alert.alert('Error', JSON.stringify(r.error));
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Register</Text>
      <TextInput placeholder="Username" value={username} onChangeText={setUsername} style={styles.input} />
      <TextInput placeholder="Email" value={email} onChangeText={setEmail} style={styles.input} keyboardType="email-address" />
      <TextInput placeholder="Password" value={password} onChangeText={setPassword} style={styles.input} secureTextEntry />
      <TextInput placeholder="Phone" value={phone} onChangeText={setPhone} style={styles.input} />
      <TextInput placeholder="Address" value={address} onChangeText={setAddress} style={styles.input} />

      <View style={{ flexDirection: 'row', marginBottom: 8 }}>
        {['user', 'driver', 'admin'].map(r => (
          <TouchableOpacity key={r} onPress={() => setRole(r)} style={{ marginRight: 8 }}>
            <Text style={{ color: role === r ? 'blue' : 'black' }}>{r}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Button title="Create account" onPress={onRegister} />
    </View>
  );
}

// ---------------- Routes Screens ----------------
function RoutesListScreen({ navigation }) {
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRoutes = async () => {
      try {
        const res = await api.get('/routes/');
        setRoutes(res.data);
      } catch {
        Alert.alert('Error', 'Failed to fetch routes');
      } finally {
        setLoading(false);
      }
    };
    fetchRoutes();
  }, []);

  if (loading) return <LoadingScreen />;

  return (
    <FlatList
      data={routes}
      keyExtractor={i => String(i.id)}
      renderItem={({ item }) => (
        <TouchableOpacity style={styles.card} onPress={() => navigation.navigate('RouteDetails', { routeId: item.id })}>
          <Text style={styles.cardTitle}>{item.origin} → {item.destination}</Text>
          <Text>Driver: {item.driver_username}</Text>
          <Text>Date: {item.date} | Plate: {item.plate_number}</Text>
        </TouchableOpacity>
      )}
    />
  );
}

function RouteDetailsScreen({ route }) {
  const { routeId } = route.params;
  const [routeData, setRouteData] = useState(null);
  const [busLoc, setBusLoc] = useState(null);
  const pollRef = useRef(null);

  useEffect(() => {
    const fetchRoute = async () => {
      const res = await api.get(`/routes/${routeId}/`);
      setRouteData(res.data);
      if (res.data.latitude && res.data.longitude)
        setBusLoc({ latitude: res.data.latitude, longitude: res.data.longitude });
    };
    fetchRoute();
    pollRef.current = setInterval(fetchRoute, 5000);
    return () => clearInterval(pollRef.current);
  }, [routeId]);

  if (!routeData) return <LoadingScreen />;

  const region = {
    latitude: busLoc?.latitude || -1.9441,
    longitude: busLoc?.longitude || 30.0619,
    latitudeDelta: 0.06,
    longitudeDelta: 0.06,
  };

  return (
    <View style={{ flex: 1 }}>
      <MapView style={{ flex: 1 }} initialRegion={region} region={region}>
        {busLoc && <Marker coordinate={busLoc} title="Bus" />}
      </MapView>
      <View style={styles.infoBar}>
        <Text style={{ fontWeight: '700' }}>{routeData.origin} → {routeData.destination}</Text>
        <Text>Driver: {routeData.driver_username}</Text>
        <Text>{busLoc ? `Live: ${busLoc.latitude.toFixed(4)}, ${busLoc.longitude.toFixed(4)}` : 'No live location'}</Text>
      </View>
    </View>
  );
}

// ---------------- Driver ----------------
function DriverScreen() {
  const [routes, setRoutes] = useState([]);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [plate, setPlate] = useState('');
  const [loading, setLoading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const intervalRef = useRef(null);

  const fetchRoutes = async () => {
    try {
      const res = await api.get('/routes/');
      setRoutes(res.data);
    } catch (e) {
      Alert.alert('Error', 'Failed to fetch routes');
    }
  };

  useEffect(() => { fetchRoutes(); }, []);

  const createRoute = async () => {
    if (!origin || !destination || !plate) return Alert.alert('Fill all fields');
    setLoading(true);
    try {
      const res = await api.post('/routes/', {
        origin,
        destination,
        plate_number: plate
      });
      Alert.alert('Success', 'Route created');
      setOrigin(''); setDestination(''); setPlate('');
      await fetchRoutes();
      setSelectedRoute(res.data.id);
    } catch (e) {
      Alert.alert('Error', JSON.stringify(e.response?.data || e.message));
    } finally {
      setLoading(false);
    }
  };

  const startSharing = async () => {
    if (!selectedRoute) return Alert.alert('Select a route first');
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return Alert.alert('Permission denied');

    setSharing(true);
    intervalRef.current = setInterval(async () => {
      const loc = await Location.getCurrentPositionAsync({});
      await api.patch(`/routes/${selectedRoute}/`, {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude
      });
    }, 5000);
  };

  const stopSharing = () => {
    setSharing(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Driver Panel</Text>

      {/* Create Route */}
      <TextInput
        placeholder="Origin"
        value={origin}
        onChangeText={setOrigin}
        style={styles.input}
      />
      <TextInput
        placeholder="Destination"
        value={destination}
        onChangeText={setDestination}
        style={styles.input}
      />
      <TextInput
        placeholder="Plate number"
        value={plate}
        onChangeText={setPlate}
        style={styles.input}
      />
      <Button
        title={loading ? 'Creating...' : 'Create Route'}
        onPress={createRoute}
        disabled={loading}
      />

      <View style={{ height: 20 }} />

      {/* Select Route to Share Location */}
      <Text style={{ fontWeight: '600', marginBottom: 8 }}>Select Route:</Text>
      <FlatList
        data={routes}
        keyExtractor={(i) => String(i.id)}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[
              styles.card,
              selectedRoute === item.id && { borderColor: 'blue', borderWidth: 1 }
            ]}
            onPress={() => setSelectedRoute(item.id)}
          >
            <Text style={styles.cardTitle}>{item.origin} → {item.destination}</Text>
            <Text>Plate: {item.plate_number}</Text>
          </TouchableOpacity>
        )}
      />

      <Button
        title={sharing ? 'Stop sharing location' : 'Start sharing location'}
        onPress={sharing ? stopSharing : startSharing}
        color={sharing ? 'red' : 'green'}
      />
    </View>
  );
}


// ---------------- Admin ----------------
function AdminScreen() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const createDriver = async () => {
    if (!username || !password) return Alert.alert('Username and password required');
    setBusy(true);
    try {
      await api.post('/auth/register/', { username, email, phone, address, password, role: 'driver' });
      Alert.alert('Driver created');
      setUsername(''); setEmail(''); setPhone(''); setAddress(''); setPassword('');
    } catch (e) {
      Alert.alert('Error', JSON.stringify(e.response?.data || e.message));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Admin — Create Driver</Text>
      <TextInput placeholder="Username" value={username} onChangeText={setUsername} style={styles.input} />
      <TextInput placeholder="Email" value={email} onChangeText={setEmail} style={styles.input} />
      <TextInput placeholder="Phone" value={phone} onChangeText={setPhone} style={styles.input} />
      <TextInput placeholder="Address" value={address} onChangeText={setAddress} style={styles.input} />
      <TextInput placeholder="Password" value={password} onChangeText={setPassword} style={styles.input} secureTextEntry />
      <Button title={busy ? 'Creating...' : 'Create Driver'} onPress={createDriver} disabled={busy} />
    </View>
  );
}

// ---------------- Account ----------------
function AccountScreen({ navigation }) {
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    // reset navigation after logout to avoid stale navigation stack
    navigation.reset({
      index: 0,
      routes: [{ name: 'Login' }],
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Account</Text>
      <Text>Username: {user?.username}</Text>
      <Text>Role: {user?.role}</Text>
      <Button title="Sign out" onPress={handleLogout} />
    </View>
  );
}


// ---------------- Navigation ----------------
const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

function HomeTabs() {
  const { user } = useAuth();
  return (
   <Tab.Navigator
  screenOptions={({ route }) => ({
    tabBarIcon: ({ focused, color, size }) => {
      let iconName;
      // 👇 You can use if/else or switch — both work
      if (route.name === 'Routes') {
        iconName = focused ? 'map' : 'map-outline';
      } else if (route.name === 'Driver') {
        iconName = focused ? 'car' : 'car-outline';
      } else if (route.name === 'Admin') {
        iconName = focused ? 'person-add' : 'person-add-outline';
      } else if (route.name === 'Account') {
        iconName = focused ? 'person' : 'person-outline';
      }

      return <Ionicons name={iconName} size={size} color={color} />;
    },
    tabBarActiveTintColor: 'blue',
    tabBarInactiveTintColor: 'gray',
    headerShown: false, // optional
  })}
>
      <Tab.Screen name="Routes" component={RoutesListScreen} />
      {user?.role === 'driver' && <Tab.Screen name="Driver" component={DriverScreen} />}
      {user?.role === 'admin' && <Tab.Screen name="Admin" component={AdminScreen} />}
      <Tab.Screen name="Account" component={AccountScreen} />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return (
    <Stack.Navigator>
      {user == null ? (
        <>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
        </>
      ) : (
        <>
          <Stack.Screen name="Home" component={HomeTabs} options={{ headerShown: false }} />
          <Stack.Screen name="RouteDetails" component={RouteDetailsScreen} options={{ title: 'Route details' }} />
        </>
      )}
    </Stack.Navigator>
  );
}

// ---------------- App ----------------
export default function App() {
  return (
    <SafeAreaProvider >
      <SafeAreaView style={{flex:1}}>
       <AuthProvider>
      <NavigationContainer independent={true}>
        <RootNavigator />
      </NavigationContainer>
    </AuthProvider>
      </SafeAreaView>
    </SafeAreaProvider>
   
  );
}

// ---------------- Styles ----------------
const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 12 },
  input: { borderWidth: 1, borderColor: '#ddd', padding: 8, borderRadius: 6, marginBottom: 8 },
  card: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#eee' },
  cardTitle: { fontWeight: '700' },
  infoBar: { padding: 12, borderTopWidth: 1, borderTopColor: '#eee' },
});
