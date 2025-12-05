// src/screens/AuthScreen.tsx
import React, { useState } from "react";
import {SafeAreaView, View, TextInput, StyleSheet, Text, Alert, KeyboardAvoidingView, Platform, TouchableOpacity,} from "react-native";
import {createUserWithEmailAndPassword, signInWithEmailAndPassword,} from "firebase/auth";
import { auth, db } from "../firebase";
import { setDoc, doc } from "firebase/firestore";

export default function AuthScreen() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleRegister = async () => {
    if (!username.trim() || !email.trim() || !password) {
      Alert.alert("Isi semua field");
      return;
    }
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await setDoc(doc(db, "users", cred.user.uid), {
        username,
        email,
        createdAt: Date.now(),
      });
      Alert.alert("Berhasil daftar", "Silakan login dengan akunmu.");
      setMode("login");
    } catch (e: any) {
      Alert.alert("Gagal daftar", e.message || String(e));
    }
  };

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      return Alert.alert("Isi email & password");
    }
    try {
      await signInWithEmailAndPassword(auth, email, password);
      // setelah ini App.tsx akan auto-navigate ke Chat via onAuthStateChanged
    } catch (e: any) {
      Alert.alert("Gagal login", e.message || String(e));
    }
  };

  const onSubmit = () => {
    if (mode === "login") handleLogin();
    else handleRegister();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#EEF2FF" }}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {/* Header / judul app */}
        <View style={styles.header}>
          <Text style={styles.appTitle}>AppJrx</Text>
          <Text style={styles.appSubtitle}>
            {mode === "login"
              ? "Silakan masukkan Email & Password"
              : "Buat akun baru untuk mulai chat."}
          </Text>
        </View>

        {/* Card form */}
        <View style={styles.card}>
          <Text style={styles.title}>
            {mode === "login" ? "Login" : "Daftar"}
          </Text>

          {mode === "register" && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Username</Text>
              <TextInput
                placeholder="Masukkan username"
                placeholderTextColor="#9CA3AF"
                style={styles.input}
                value={username}
                onChangeText={setUsername}
              />
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              placeholder="contoh@email.com"
              placeholderTextColor="#9CA3AF"
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              placeholder="••••••••"
              placeholderTextColor="#9CA3AF"
              style={styles.input}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
          </View>

          <TouchableOpacity style={styles.primaryButton} onPress={onSubmit}>
            <Text style={styles.primaryButtonText}>
              {mode === "login" ? "Masuk" : "Daftar"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.switchRow}
            onPress={() =>
              setMode((m) => (m === "login" ? "register" : "login"))
            }
          >
            <Text style={styles.switchText}>
              {mode === "login"
                ? "Belum punya akun? "
                : "Sudah punya akun? "}
              <Text style={styles.switchTextHighlight}>
                {mode === "login" ? "Daftar" : "Masuk"}
              </Text>
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: "center",
  },
  header: {
    marginBottom: 24,
  },
  appTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1F2937",
    textAlign: "center",
  },
  appSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 6,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 22,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 16,
    color: "#111827",
  },
  inputGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#111827",
    backgroundColor: "#F9FAFB",
  },
  primaryButton: {
    backgroundColor: "#2563EB",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 10,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  switchRow: {
    marginTop: 14,
    alignItems: "center",
  },
  switchText: {
    fontSize: 13,
    color: "#6B7280",
  },
  switchTextHighlight: {
    color: "#2563EB",
    fontWeight: "600",
  },
});
