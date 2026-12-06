import { ActivityIndicator, Text, View } from "react-native";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { AuthProvider, useAuth } from "./src/AuthContext";
import LoginScreen from "./src/screens/LoginScreen";
import RegisterScreen from "./src/screens/RegisterScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import InsightsScreen from "./src/screens/InsightsScreen";
import TransactionsScreen from "./src/screens/TransactionsScreen";
import UploadScreen from "./src/screens/UploadScreen";
import SettingsScreen from "./src/screens/SettingsScreen";
import { colors } from "./src/theme";
import { resolveApiUrl, IS_PROD } from "./src/config";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.paper,
    card: colors.paperRaised,
    text: colors.ink,
    border: colors.rule,
    primary: colors.stamp,
  },
};

function tabIcon(name, focused) {
  return <Ionicons name={name} size={22} color={focused ? colors.stamp : colors.inkFaint} />;
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.paperRaised },
        headerTitleStyle: { fontWeight: "800", color: colors.ink },
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: colors.paperRaised,
          borderTopColor: colors.rule,
        },
        tabBarActiveTintColor: colors.stamp,
        tabBarInactiveTintColor: colors.inkFaint,
      }}
    >
      <Tab.Screen
        name="Home"
        component={DashboardScreen}
        options={{
          title: "Home",
          tabBarIcon: ({ focused }) => tabIcon(focused ? "home" : "home-outline", focused),
        }}
      />
      <Tab.Screen
        name="Insights"
        component={InsightsScreen}
        options={{
          title: "Insights",
          tabBarIcon: ({ focused }) => tabIcon(focused ? "analytics" : "analytics-outline", focused),
        }}
      />
      <Tab.Screen
        name="Upload"
        component={UploadScreen}
        options={{
          title: "Import",
          tabBarIcon: ({ focused }) => tabIcon(focused ? "cloud-upload" : "cloud-upload-outline", focused),
        }}
      />
      <Tab.Screen
        name="Ledger"
        component={TransactionsScreen}
        options={{
          tabBarIcon: ({ focused }) => tabIcon(focused ? "list" : "list-outline", focused),
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarIcon: ({ focused }) => tabIcon(focused ? "settings" : "settings-outline", focused),
        }}
      />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator size="large" color={colors.stamp} />
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.paperRaised },
        headerTitleStyle: { fontWeight: "800", color: colors.ink },
        headerTintColor: colors.stampDeep,
        contentStyle: { backgroundColor: colors.paper },
      }}
    >
      {user ? (
        <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
      ) : (
        <>
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Register" component={RegisterScreen} options={{ title: "Create account" }} />
        </>
      )}
    </Stack.Navigator>
  );
}

function ConfigGate({ children }) {
  try {
    resolveApiUrl();
    return children;
  } catch (err) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          padding: 24,
          backgroundColor: colors.paper,
        }}
      >
        <Text style={{ fontSize: 22, fontWeight: "800", color: colors.debit, marginBottom: 8 }}>
          Production config error
        </Text>
        <Text style={{ color: colors.inkSoft, lineHeight: 20 }}>{err.message}</Text>
        {!IS_PROD ? null : (
          <Text style={{ color: colors.inkFaint, marginTop: 12, lineHeight: 18 }}>
            Set EXPO_PUBLIC_API_URL to your public HTTPS API before building the Play Store AAB.
          </Text>
        )}
      </View>
    );
  }
}

export default function App() {
  return (
    <ConfigGate>
      <AuthProvider>
        <NavigationContainer theme={navTheme}>
          <StatusBar style="dark" />
          <RootNavigator />
        </NavigationContainer>
      </AuthProvider>
    </ConfigGate>
  );
}
