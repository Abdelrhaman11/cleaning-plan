import { Platform } from 'react-native';

/** Emulators cannot reach the host machine through "localhost" on Android. */
const fallback = Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL?.trim() || fallback).replace(/\/+$/, '');
