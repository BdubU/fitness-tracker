import AsyncStorage from '@react-native-async-storage/async-storage';

export interface LoggedSet {
  id: string;
  exercise: string;
  weight: string;
  reps: string;
  completed: boolean;
  timestamp: string;
}

const STORAGE_KEY = '@fitness_tracker_sets_v1';

export async function loadSets(): Promise<LoggedSet[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as LoggedSet[]) : [];
  } catch (error) {
    console.error('Failed to load workout sets:', error);
    return [];
  }
}

export async function saveSets(sets: LoggedSet[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(sets));
  } catch (error) {
    console.error('Failed to save workout sets:', error);
  }
}

export async function clearAllSets(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear workout sets:', error);
  }
}