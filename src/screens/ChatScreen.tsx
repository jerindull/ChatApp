// src/screens/ChatScreen.tsx
import React, { useEffect, useState, useRef } from "react";
import {SafeAreaView, View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Image, KeyboardAvoidingView, Platform, ActivityIndicator, Keyboard, Alert, PermissionsAndroid} from "react-native";
import { messagesCollection, db, storage } from "../firebase";
import { query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, getDoc } from "firebase/firestore";
import { ref as storageRef, uploadBytes, getDownloadURL, uploadString } from "firebase/storage";
import * as ImagePicker from "react-native-image-picker";
import { saveMessagesLocal, loadMessagesLocal, loadPendingMessages, savePendingMessages } from "../utils/storage";
import NetInfo from "@react-native-community/netinfo";
import RNBlobUtil from "react-native-blob-util";


// Message type
type MessageType = {
  id?: string;
  text?: string;
  user: string;
  uid?: string;
  imageUrl?: string | null;
  createdAt?: any;
  imageUri?: string;
};

export default function ChatScreen({ route }: any) {
  const { uid } = route.params;
  const [username, setUsername] = useState<string>("User");
  const [message, setMessage] = useState<string>("");
  const [messages, setMessages] = useState<MessageType[]>([]);
  const [isConnected, setIsConnected] = useState<boolean>(true);
  const [loadingUsername, setLoadingUsername] = useState<boolean>(true);
  const pendingRef = useRef<MessageType[]>([]);
  const flatRef = useRef<FlatList<any>>(null);

  // format time small
  const formatTime = (cAt: any) => {
    try {
      if (!cAt) return "";
      if (typeof cAt === "number") return new Date(cAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      if (cAt.toDate) return cAt.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      return String(cAt);
    } catch {
      return "";
    }
  };

  // request read permission (Android)
  const requestReadPermission = async () => {
    if (Platform.OS !== "android") return true;
    try {
      // Platform.Version bisa string/number, cast ke number
      const sdkInt = typeof Platform.Version === "number" ? Platform.Version : parseInt(String(Platform.Version), 10);
      if (sdkInt >= 33) {
        // Android 13+
        const granted = await PermissionsAndroid.request("android.permission.READ_MEDIA_IMAGES", {
          title: "Izin Akses Foto",
          message: "Aplikasi membutuhkan izin untuk mengakses foto agar dapat mengunggah gambar.",
          buttonNeutral: "Tanya Nanti",
          buttonNegative: "Batal",
          buttonPositive: "OK",
        });
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } else {
        // Android <= 12
        const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE, {
          title: "Izin Akses Foto",
          message: "Aplikasi membutuhkan izin untuk mengakses foto agar dapat mengunggah gambar.",
          buttonNeutral: "Tanya Nanti",
          buttonNegative: "Batal",
          buttonPositive: "OK",
        });
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      }
    } catch (err) {
      console.warn("Permission error", err);
      return false;
    }
  };

  // fetch username + local messages
  useEffect(() => {
    (async () => {
      try {
        const userDoc = await getDoc(doc(db, "users", uid));
        if (userDoc.exists()) {
          const d = userDoc.data() as any;
          if (d.username) setUsername(d.username);
        }
      } catch (e) {
        console.warn("Fetch username failed", e);
      } finally {
        setLoadingUsername(false);
      }

      try {
        const local = await loadMessagesLocal();
        if (local && local.length) setMessages(local);
      } catch (e) {
        console.warn("loadMessagesLocal", e);
      }

      try {
        const pending = await loadPendingMessages();
        pendingRef.current = pending || [];
      } catch (e) {
        console.warn("loadPendingMessages", e);
      }
    })();

    const unsubNet = NetInfo.addEventListener((s) => setIsConnected(Boolean(s.isConnected)));
    return () => unsubNet();
  }, [uid]);

  // realtime snapshot
  useEffect(() => {
    const q = query(messagesCollection, orderBy("createdAt", "asc"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const out: MessageType[] = [];
        snap.forEach((d) => out.push({ id: d.id, ...(d.data() as any) }));
        setMessages(out);
        saveMessagesLocal(out).catch((e) => console.warn("saveMessagesLocal failed", e));
        setTimeout(() => flatRef.current?.scrollToEnd?.({ animated: true }), 200);
      },
      (err) => console.warn("onSnapshot", err)
    );
    return () => unsub();
  }, []);

  // flush pending when online
  useEffect(() => {
    if (isConnected && pendingRef.current.length > 0) {
      (async () => {
        const q = [...pendingRef.current];
        for (const m of q) {
          try {
            if (m.imageUri) {
              const url = await uploadImageToFirebase(m.imageUri!, uid);
              m.imageUrl = url;
            }
            await addDoc(messagesCollection, {
              text: m.text || null,
              user: m.user,
              uid: m.uid,
              imageUrl: m.imageUrl || null,
              createdAt: serverTimestamp(),
            });
          } catch (e) {
            console.warn("flush pending error", e);
          }
        }
        pendingRef.current = [];
        await savePendingMessages([]);
      })();
    }
  }, [isConnected, uid]);

  // XHR upload fallback
  // gunakan ini GANTIKAN fungsi uploadImageToFirebase yang lama
  const uploadImageToFirebase = async (uri: string, uid: string) => {
    try {
      console.log("uploadImageToFirebase uri:", uri);

    // buat nama file dan ref
    const filename = `images/${uid}_${Date.now()}.jpg`;
    const fileRef = storageRef(storage, filename);

    // jika uri sudah berupa base64 data uri (jarang), strip header:
    if (uri.startsWith("data:")) {
      // uri = data:<mime>;base64,<data>
      const base64 = uri.split(",")[1];
      await uploadString(fileRef, base64, "base64");
      return await getDownloadURL(fileRef);
    }

    // gunakan RNBlobUtil untuk baca file menjadi base64 (mendukung content:// pada Android)
    const b64 = await RNBlobUtil.fs.readFile(uri, "base64");
    // unggah sebagai base64 string
    await uploadString(fileRef, b64, "base64");
    const downloadUrl = await getDownloadURL(fileRef);
    return downloadUrl;
  } catch (err: any) {
    console.warn("UPLOAD IMAGE ERROR (base64 method):", err);
    Alert.alert("Gagal upload gambar", err?.message || String(err));
    throw err;
  }
};

  // pick image & upload (use base64 via picker or via RNBlobUtil fallback)
  // GANTIKAN fungsi pickImageAndSend lama
const pickImageAndSend = async () => {
  try {
    const ok = await requestReadPermission();
    if (!ok) {
      Alert.alert("Izin ditolak", "Aplikasi tidak dapat mengakses foto tanpa izin.");
      return;
    }

    ImagePicker.launchImageLibrary({ mediaType: "photo", quality: 0.7, includeBase64: true }, async (resp) => {
      try {
        if (resp.didCancel) return;
        if (resp.errorMessage) {
          Alert.alert("ImagePicker Error", resp.errorMessage);
          return;
        }
        const asset = resp.assets && resp.assets[0];
        if (!asset || !asset.uri) return;

        console.log("Picked asset:", { uri: asset.uri, size: asset.fileSize, type: asset.type, hasBase64: !!asset.base64 });

        const localMsg: MessageType = {
          text: "",
          user: username,
          uid,
          createdAt: Date.now(),
          imageUrl: null,
          imageUri: asset.uri,
        };

        if (isConnected) {
          try {
            let downloadUrl: string | null = null;

            if (asset.base64) {
              // kalau pickernya memberikan base64 langsung, unggah itu
              const filename = `images/${uid}_${Date.now()}.jpg`;
              const fileRef = storageRef(storage, filename);
              await uploadString(fileRef, asset.base64, "base64");
              downloadUrl = await getDownloadURL(fileRef);
            } else {
              // jika tidak ada base64, gunakan uploadImageToFirebase yang membaca file via RNBlobUtil
              downloadUrl = await uploadImageToFirebase(asset.uri!, uid);
            }

            if (downloadUrl) {
              await addDoc(messagesCollection, {
                text: "",
                user: username,
                uid,
                imageUrl: downloadUrl,
                createdAt: serverTimestamp(),
              });
            } else {
              throw new Error("Tidak dapat mendapatkan download URL");
            }
          } catch (e: any) {
            console.warn("Upload immediate failed", e);
            // fallback: simpan pending & tampilkan preview lokal
            pendingRef.current.push(localMsg);
            await savePendingMessages(pendingRef.current);
            const updated = [...messages, localMsg];
            setMessages(updated);
            await saveMessagesLocal(updated);
            Alert.alert("Gagal upload langsung", e.message || "Coba lagi nanti.");
          }
        } else {
          // offline: simpan pending & preview lokal
          pendingRef.current.push(localMsg);
          await savePendingMessages(pendingRef.current);
          const updated = [...messages, localMsg];
          setMessages(updated);
          await saveMessagesLocal(updated);
        }
      } catch (e: any) {
        console.warn("pickImageAndSend inner error", e);
        Alert.alert("Error", e.message || "Gagal memproses gambar");
      }
    });
  } catch (e: any) {
    console.warn("pickImageAndSend error", e);
    Alert.alert("Error", e.message || "Gagal membuka galeri");
  }
};



  const sendMessage = async () => {
    if (!message.trim()) return;
    const payload: MessageType = { text: message.trim(), user: username, uid, createdAt: serverTimestamp() };
    setMessage("");
    Keyboard.dismiss();
    if (isConnected) {
      try {
        await addDoc(messagesCollection, payload);
      } catch (e: any) {
        console.warn("addDoc failed", e);
        pendingRef.current.push({ ...payload, createdAt: Date.now() });
        await savePendingMessages(pendingRef.current);
        const updated = [...messages, { ...payload, createdAt: Date.now() }];
        setMessages(updated);
        await saveMessagesLocal(updated);
      }
    } else {
      const local = { ...payload, createdAt: Date.now() };
      pendingRef.current.push(local);
      await savePendingMessages(pendingRef.current);
      const updated = [...messages, local];
      setMessages(updated);
      await saveMessagesLocal(updated);
    }
  };

  const Bubble = ({ item }: { item: MessageType }) => {
    const mine = item.uid === uid;
    return (
      <View style={[styles.bubbleRow, mine ? styles.rowRight : styles.rowLeft]}>
        {!mine && <View style={styles.avatar}><Text style={styles.avatarText}>{item.user?.charAt(0)?.toUpperCase() || "U"}</Text></View>}
        <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
          {item.text ? <Text style={styles.msgText}>{item.text}</Text> : null}
          {item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={styles.msgImage} /> : null}
          <Text style={styles.timeText}>{formatTime(item.createdAt)}</Text>
        </View>
        {mine && <View style={styles.avatarRight}><Text style={styles.avatarText}>{username?.charAt(0)?.toUpperCase()}</Text></View>}
      </View>
    );
  };

  if (loadingUsername) {
    return (
      <SafeAreaView style={[styles.root]}>
        <ActivityIndicator style={{ marginTop: 30 }} />
        <Text style={{ alignSelf: "center", marginTop: 8 }}>Memuat pengguna...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Chat</Text>
      </View>

      <FlatList
        ref={flatRef}
        data={messages}
        keyExtractor={(it, idx) => it.id ?? String(idx)}
        renderItem={({ item }) => <Bubble item={item} />}
        contentContainerStyle={{ padding: 12, paddingBottom: 20 }}
        onContentSizeChange={() => flatRef.current?.scrollToEnd?.({ animated: true })}
      />

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.inputRow}>
          <TouchableOpacity onPress={pickImageAndSend} style={styles.attachBtn}>
            <Text style={{ fontSize: 18 }}>📷</Text>
          </TouchableOpacity>
          <TextInput
            placeholder="Ketik pesan..."
            value={message}
            onChangeText={setMessage}
            style={styles.input}
            returnKeyType="send"
            onSubmitEditing={sendMessage}
          />
          <TouchableOpacity onPress={sendMessage} style={styles.sendBtn}>
            <Text style={styles.sendText}>KIRIM</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F3F4F6" },
  header: { height: 56, justifyContent: "center", paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: "#E5E7EB", backgroundColor: "#fff" },
  headerTitle: { fontSize: 18, fontWeight: "600", color: "#0F172A" },

  bubbleRow: { flexDirection: "row", marginVertical: 6, alignItems: "flex-end" },
  rowLeft: { justifyContent: "flex-start" },
  rowRight: { justifyContent: "flex-end" },

  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#E0E7FF", alignItems: "center", justifyContent: "center", marginRight: 8 },
  avatarRight: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#C7F9E8", alignItems: "center", justifyContent: "center", marginLeft: 8 },
  avatarText: { fontWeight: "700", color: "#0F172A" },

  bubble: { maxWidth: "78%", padding: 10, borderRadius: 12, shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  bubbleMine: { backgroundColor: "#DFF7FF", borderTopRightRadius: 4 },
  bubbleOther: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 4 },

  msgText: { fontSize: 14, lineHeight: 18, color: "#0F172A" },
  msgImage: { width: 180, height: 110, borderRadius: 10, marginTop: 8 },

  timeText: { fontSize: 10, color: "#64748B", marginTop: 6, alignSelf: "flex-end" },

  inputRow: { flexDirection: "row", padding: 8, alignItems: "center", backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#E5E7EB" },
  attachBtn: { padding: 8, marginRight: 6 },
  input: { flex: 1, backgroundColor: "#F8FAFC", borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: "#E6EEF8" },
  sendBtn: { backgroundColor: "#2563EB", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, marginLeft: 8 },
  sendText: { color: "#fff", fontWeight: "600" },
});
