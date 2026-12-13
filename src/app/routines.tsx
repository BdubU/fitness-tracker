import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

interface RoutineExercise {
  name: string;
  targetSets: string;
  targetReps: string;
  restSeconds: number;
}

interface RoutineTemplate {
  id: string;
  title: string;
  focus: string;
  exercises: RoutineExercise[];
}

const ROUTINES: RoutineTemplate[] = [
  {
    id: 'push',
    title: 'Push Day',
    focus: 'Chest, Shoulders & Triceps',
    exercises: [
      { name: 'Bench Press', targetSets: '4 sets', targetReps: '6–8 reps', restSeconds: 120 },
      { name: 'Overhead Press', targetSets: '3 sets', targetReps: '8–10 reps', restSeconds: 90 },
      { name: 'Incline Dumbbell Press', targetSets: '3 sets', targetReps: '10–12 reps', restSeconds: 90 },
      { name: 'Lateral Raises', targetSets: '3 sets', targetReps: '12–15 reps', restSeconds: 60 },
      { name: 'Tricep Pushdowns', targetSets: '3 sets', targetReps: '12–15 reps', restSeconds: 60 },
    ],
  },
  {
    id: 'pull',
    title: 'Pull Day',
    focus: 'Back, Rear Delts & Biceps',
    exercises: [
      { name: 'Deadlift', targetSets: '3 sets', targetReps: '5 reps', restSeconds: 120 },
      { name: 'Barbell Row', targetSets: '4 sets', targetReps: '8–10 reps', restSeconds: 90 },
      { name: 'Pull-Ups', targetSets: '3 sets', targetReps: '8–12 reps', restSeconds: 90 },
      { name: 'Face Pulls', targetSets: '3 sets', targetReps: '15 reps', restSeconds: 60 },
      { name: 'Barbell Curls', targetSets: '3 sets', targetReps: '10–12 reps', restSeconds: 60 },
    ],
  },
  {
    id: 'legs',
    title: 'Leg Day',
    focus: 'Quads, Hamstrings, Glutes & Calves',
    exercises: [
      { name: 'Squat', targetSets: '4 sets', targetReps: '6–8 reps', restSeconds: 120 },
      { name: 'Romanian Deadlift', targetSets: '3 sets', targetReps: '8–10 reps', restSeconds: 90 },
      { name: 'Leg Press', targetSets: '3 sets', targetReps: '10–12 reps', restSeconds: 90 },
      { name: 'Leg Curls', targetSets: '3 sets', targetReps: '12–15 reps', restSeconds: 60 },
      { name: 'Standing Calf Raises', targetSets: '4 sets', targetReps: '15–20 reps', restSeconds: 60 },
    ],
  },
];

export default function RoutinesScreen() {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string>('push');

  const activeRoutine = ROUTINES.find((r) => r.id === selectedId) || ROUTINES[0];

  const handleLoadExercise = (exerciseName: string) => {
    router.push({
      pathname: '/',
      params: { presetExercise: exerciseName },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text style={styles.screenTitle}>Workout Splits</Text>
        <Text style={styles.screenSubtitle}>
          Pick a routine, then tap any movement to load it into the logger.
        </Text>

        {/* Split Selector Pills */}
        <View style={styles.tabRow}>
          {ROUTINES.map((routine) => {
            const active = routine.id === selectedId;
            return (
              <Pressable
                key={routine.id}
                style={[styles.splitPill, active && styles.splitPillActive]}
                onPress={() => setSelectedId(routine.id)}
              >
                <Text style={[styles.splitPillText, active && styles.splitPillTextActive]}>
                  {routine.title}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Active Routine Card */}
        <View style={styles.focusBanner}>
          <Text style={styles.focusTitle}>{activeRoutine.title}</Text>
          <Text style={styles.focusSubtitle}>{activeRoutine.focus}</Text>
        </View>

        <ScrollView contentContainerStyle={styles.listContent}>
          {activeRoutine.exercises.map((item) => (
            <View key={item.name} style={styles.exerciseCard}>
              <View style={styles.exerciseInfo}>
                <Text style={styles.exerciseName}>{item.name}</Text>
                <Text style={styles.exerciseMeta}>
                  {item.targetSets} • {item.targetReps} • {item.restSeconds}s rest
                </Text>
              </View>

              <Pressable
                style={styles.loadButton}
                onPress={() => handleLoadExercise(item.name)}
              >
                <Text style={styles.loadButtonText}>Load →</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#121212',
    paddingTop: Platform.OS === 'android' ? 28 : 0,
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  screenTitle: {
    color: '#F9FAFB',
    fontSize: 22,
    fontWeight: '800',
  },
  screenSubtitle: {
    color: '#9CA3AF',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  splitPill: {
    flex: 1,
    backgroundColor: '#1E1E1E',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2C2C2C',
  },
  splitPillActive: {
    backgroundColor: '#1D4ED8',
    borderColor: '#3B82F6',
  },
  splitPillText: {
    color: '#9CA3AF',
    fontWeight: '700',
    fontSize: 14,
  },
  splitPillTextActive: {
    color: '#FFFFFF',
  },
  focusBanner: {
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2C2C2C',
  },
  focusTitle: {
    color: '#F9FAFB',
    fontSize: 17,
    fontWeight: '700',
  },
  focusSubtitle: {
    color: '#22C55E',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  listContent: {
    paddingBottom: 24,
  },
  exerciseCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseName: {
    color: '#F9FAFB',
    fontSize: 16,
    fontWeight: '600',
  },
  exerciseMeta: {
    color: '#9CA3AF',
    fontSize: 13,
    marginTop: 3,
  },
  loadButton: {
    backgroundColor: '#2563EB',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  loadButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});