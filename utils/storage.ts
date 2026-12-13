import AsyncStorage from '@react-native-async-storage/async-storage';

export interface LoggedSet {
  id: string;
  exercise: string;
  weight: string;
  reps: string;
  completed: boolean;
  timestamp: string;
  dateKey?: string; // YYYY-MM-DD for session grouping and heatmap
}

export interface BodyMetric {
  id: string;
  dateKey: string;
  bodyweight: string; // lbs
  waist: string;      // inches (optional)
}

const STORAGE_KEY = '@fitness_tracker_sets_v1';
const METRICS_STORAGE_KEY = '@fitness_tracker_body_metrics_v1';

export function getTodayDateKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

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

export async function loadBodyMetrics(): Promise<BodyMetric[]> {
  try {
    const raw = await AsyncStorage.getItem(METRICS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as BodyMetric[]) : [];
  } catch (error) {
    console.error('Failed to load body metrics:', error);
    return [];
  }
}

export async function saveBodyMetrics(metrics: BodyMetric[]): Promise<void> {
  try {
    await AsyncStorage.setItem(METRICS_STORAGE_KEY, JSON.stringify(metrics));
  } catch (error) {
    console.error('Failed to save body metrics:', error);
  }
}

export interface RoutineExercise {
  name: string;
  targetSets: string;
  targetReps: string;
  restSeconds: number;
}

export interface RoutineTemplate {
  id: string;
  title: string;
  focus: string;
  isCustom?: boolean;
  exercises: RoutineExercise[];
}

const ROUTINES_STORAGE_KEY = '@fitness_tracker_custom_routines_v1';

export async function loadCustomRoutines(): Promise<RoutineTemplate[]> {
  try {
    const raw = await AsyncStorage.getItem(ROUTINES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as RoutineTemplate[]) : [];
  } catch (error) {
    console.error('Failed to load custom routines:', error);
    return [];
  }
}

export async function saveCustomRoutines(routines: RoutineTemplate[]): Promise<void> {
  try {
    await AsyncStorage.setItem(ROUTINES_STORAGE_KEY, JSON.stringify(routines));
  } catch (error) {
    console.error('Failed to save custom routines:', error);
  }
}

export function generateWorkoutCSV(sets: LoggedSet[], metrics: BodyMetric[] = []): string {
  const header = 'Date,Time,Exercise,Weight (lbs),Reps,Volume (lbs),Completed';
  const rows = sets.map((s) => {
    const date = s.dateKey || getTodayDateKey();
    const safeExercise = `"${s.exercise.replace(/"/g, '""')}"`;
    const weightNum = parseFloat(s.weight) || 0;
    const repsNum = parseInt(s.reps, 10) || 0;
    const volume = weightNum * repsNum;
    return `${date},"${s.timestamp}",${safeExercise},${weightNum},${repsNum},${volume},${s.completed ? 'Yes' : 'No'}`;
  });

  const sections = [header, ...rows];

  if (metrics.length > 0) {
    sections.push('');
    sections.push('Date,Bodyweight (lbs),Waist (in)');
    for (const m of metrics) {
      sections.push(`${m.dateKey},${m.bodyweight || ''},${m.waist || ''}`);
    }
  }

  return sections.join('\n');
}