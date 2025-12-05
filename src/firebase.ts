// src/firebase.ts
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  getFirestore,
  collection,
  CollectionReference,
  DocumentData,
} from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyCqozy1w1x4obUOQhZaavsj0sRzNzYSSY8",
  authDomain: "appjrx.firebaseapp.com",
  projectId: "appjrx",
  storageBucket: "appjrx.firebasestorage.app",
  messagingSenderId: "34694823666",
  appId: "1:34694823666:web:9d874f7a3478c183ae1a6b",
  measurementId: "G-NX1YLTRCP5",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// collection references
const messagesCollection = collection(db, "messages") as CollectionReference<DocumentData>;
const usersCollection = collection(db, "users") as CollectionReference<DocumentData>;

export { app, auth, db, storage, messagesCollection, usersCollection };
