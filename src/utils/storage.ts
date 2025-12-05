// src/utils/storage.ts
import AsyncStorage from "@react-native-async-storage/async-storage";

export async function saveMessagesLocal(messages: any[]) {
  try {
    await AsyncStorage.setItem("messages_local_v1", JSON.stringify(messages));
  } catch (e) {
    console.warn("Failed save messages local", e);
  }
}

export async function loadMessagesLocal(): Promise<any[]> {
  try {
    const raw = await AsyncStorage.getItem("messages_local_v1");
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.warn("Failed load messages local", e);
    return [];
  }
}

export async function savePendingMessages(queue: any[]) {
  try {
    await AsyncStorage.setItem("pending_msgs_v1", JSON.stringify(queue));
  } catch (e) {
    console.warn("Failed save pending", e);
  }
}
export async function loadPendingMessages(): Promise<any[]> {
  try {
    const raw = await AsyncStorage.getItem("pending_msgs_v1");
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}
