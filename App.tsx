// App.tsx (root)
import React, { useEffect, useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import AuthScreen from "./src/screens/AuthScreen";
import ChatScreen from "./src/screens/ChatScreen";
import { auth } from "./src/firebase";
import { onAuthStateChanged, User } from "firebase/auth";

export type RootStackParamList = {
  Auth: undefined;
  Chat: { username: string; uid: string };
};
const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (initializing) setInitializing(false);
    });
    return () => unsub();
  }, []);

  if (initializing) return null; // or a loading spinner

  return (
    <NavigationContainer>
      <Stack.Navigator>
        {!user ? (
          <Stack.Screen name="Auth" component={AuthScreen} options={{ title: "Masuk / Daftar" }} />
        ) : (
          // We'll read username from Firestore when navigate; for simplicity pass uid
          <Stack.Screen
            name="Chat"
            component={ChatScreen}
            initialParams={{ username: "User", uid: user.uid }}
          />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
