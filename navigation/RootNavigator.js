import { NavigationContainer, DefaultTheme, DarkTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useTheme } from "../context/ThemeContext";

import HomeScreen from "../screens/HomeScreen";
import PreviewScreen from "../screens/PreviewScreen";
import HistoryScreen from "../screens/HistoryScreen";
import QueueScreen from "../screens/QueueScreen";
import StatusSaverScreen from "../screens/StatusSaverScreen";

const Stack = createNativeStackNavigator();

export default function RootNavigator() {
  const { colors, isDark } = useTheme();

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      primary: colors.primary,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
        <Stack.Screen
          name="Preview"
          component={PreviewScreen}
          options={{ title: "Preview & Download" }}
        />
        <Stack.Screen name="History" component={HistoryScreen} options={{ title: "History" }} />
        <Stack.Screen name="Queue" component={QueueScreen} options={{ title: "Download Queue" }} />
        <Stack.Screen
          name="StatusSaver"
          component={StatusSaverScreen}
          options={{ title: "WhatsApp Status Saver" }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
