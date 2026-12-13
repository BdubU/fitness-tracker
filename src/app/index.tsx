import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Vibration,
  View,
} from 'react-native';
// Change to '../../../utils/storage' if this file is inside src/app/(tabs)/index.tsx
import { loadSets, LoggedSet, saveSets } from '../../utils/storage';

const REST_PRESETS = [60, 90, 120];
const EXERCISE_PRESETS = [
  'Bench Press',
  'Squat',
  'Deadlift',
  'Overhead Press',
  'Barbell Row',
  'Pull-Ups',
];

export default function WorkoutLoggerScreen() {
  const { presetExercise } = useLocalSearchParams<{ presetExercise?: string }>();

  const [exercise, setExercise] = useState('');
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [sets, setSets] = useState<LoggedSet[]>([]);

  // Rest timer state
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerActive, setTimerActive] = useState(false);

  // Fill exercise input when navigated from Routines tab
  useEffect(() => {
    if (presetExercise) {
      setExercise(presetExercise);
    }
  }, [presetExercise]);

  // Load saved sets on mount
  useEffect(() => {
    (async () => {
      const saved = await loadSets();
      setSets(saved);
    })();
  }, []);

  // Countdown tick with vibration alert on completion
  useEffect(() => {
    if (!timerActive) return;

    if (secondsLeft <= 0) {
      setTimerActive(false);
      Vibration.vibrate([0, 400, 200, 400]);
      return;
    }

    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [timerActive, secondsLeft]);

  const startTimer = (duration: number) => {
    Vibration.cancel();
    setSecondsLeft(duration);
    setTimerActive(true);
  };

  const stopTimer = () => {
    Vibration.cancel();
    setTimerActive(false);
    setSecondsLeft(0);
  };

  const handleAddSet = async () => {
    const trimmedExercise = exercise.trim();
    if (!trimmedExercise) {
      Alert.alert('Missing Exercise', 'Select or enter an exercise name before logging a set.');
      return;
    }

    const newSet: LoggedSet = {
      id: Date.now().toString(),
      exercise: trimmedExercise,
      weight: weight.trim() || '0',
      reps: reps.trim() || '0',
      completed: true,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const updated = [newSet, ...sets];
    setSets(updated);
    await saveSets(updated);

    setReps('');
    startTimer(90);
  };

  const toggleSetCompleted = async (id: string) => {
    const updated = sets.map((item) =>
      item.id === id ? { ...item, completed: !item.completed } : item
    );
    setSets(updated);
    await saveSets(updated);
  };

  const deleteSet = async (id: string) => {
    const updated = sets.filter((item) => item.id !== id);
    setSets(updated);
    await saveSets(updated);
  };

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header & Rest Timer Card */}
        <View style={styles.timerCard}>
          <View>
            <Text style={styles.timerLabel}>REST TIMER</Text>
            <Text style={[styles.timerValue, timerActive && styles.timerValueActive]}>
              {secondsLeft > 0 ? formatTime(secondsLeft) : 'Ready'}
            </Text>
          </View>

          <View style={styles.presetRow}>
            {REST_PRESETS.map((sec) => (
              <Pressable
                key={sec}
                style={styles.presetButton}
                onPress={() => startTimer(sec)}
              >
                <Text style={styles.presetText}>{sec}s</Text>
              </Pressable>
            ))}
            {timerActive && (
              <Pressable style={styles.stopButton} onPress={stopTimer}>
                <Text style={styles.stopText}>Stop</Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Log Set Form */}
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>Log a Set</Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {EXERCISE_PRESETS.map((preset) => {
              const isSelected = exercise.trim().toLowerCase() === preset.toLowerCase();
              return (
                <Pressable
                  key={preset}
                  style={[styles.chip, isSelected && styles.chipSelected]}
                  onPress={() => setExercise(preset)}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                    {preset}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <TextInput
            style={styles.input}
            placeholder="Exercise (e.g., Bench Press)"
            placeholderTextColor="#888"
            value={exercise}
            onChangeText={setExercise}
          />
          <View style={styles.rowInputs}>
            <TextInput
              style={[styles.input, styles.halfInput]}
              placeholder="Weight (lbs)"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={weight}
              onChangeText={setWeight}
            />
            <TextInput
              style={[styles.input, styles.halfInput]}
              placeholder="Reps"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={reps}
              onChangeText={setReps}
            />
          </View>
          <Pressable style={styles.addButton} onPress={handleAddSet}>
            <Text style={styles.addButtonText}>+ Log Set & Start 90s Rest</Text>
          </Pressable>
        </View>

        {/* Logged Sets List */}
        <Text style={styles.listHeader}>Today&apos;s Sets ({sets.length})</Text>
        <FlatList
          data={sets}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No sets logged yet. Tap a preset or type above.</Text>
          }
          renderItem={({ item }) => (
            <View style={styles.setRow}>
              <Pressable
                style={styles.setInfo}
                onPress={() => toggleSetCompleted(item.id)}
              >
                <Text style={[styles.setExercise, !item.completed && styles.uncheckedText]}>
                  {item.completed ? '✓ ' : '○ '}
                  {item.exercise}
                </Text>
                <Text style={styles.setDetails}>
                  {item.weight} lbs × {item.reps} reps • {item.timestamp}
                </Text>
              </Pressable>

              <Pressable onPress={() => deleteSet(item.id)} style={styles.deleteButton}>
                <Text style={styles.deleteText}>✕</Text>
              </Pressable>
            </View>
          )}
        />
      </KeyboardAvoidingView>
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
  timerCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#2C2C2C',
  },
  timerLabel: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  timerValue: {
    color: '#22C55E',
    fontSize: 28,
    fontWeight: '800',
    marginTop: 2,
  },
  timerValueActive: {
    color: '#F59E0B',
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetButton: {
    backgroundColor: '#2A2A2A',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  presetText: {
    color: '#F3F4F6',
    fontWeight: '600',
    fontSize: 13,
  },
  stopButton: {
    backgroundColor: '#DC2626',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  stopText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 13,
  },
  formCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#2C2C2C',
  },
  sectionTitle: {
    color: '#F9FAFB',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  chipsRow: {
    gap: 8,
    paddingBottom: 10,
  },
  chip: {
    backgroundColor: '#2A2A2A',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#3A3A3A',
  },
  chipSelected: {
    backgroundColor: '#1D4ED8',
    borderColor: '#3B82F6',
  },
  chipText: {
    color: '#D1D5DB',
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: '#2A2A2A',
    color: '#FFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    marginBottom: 10,
  },
  rowInputs: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  halfInput: {
    flex: 1,
  },
  addButton: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 2,
  },
  addButtonText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
  },
  listHeader: {
    color: '#D1D5DB',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  listContent: {
    paddingBottom: 24,
  },
  emptyText: {
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 24,
    fontSize: 14,
  },
  setRow: {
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
  setInfo: {
    flex: 1,
  },
  setExercise: {
    color: '#F9FAFB',
    fontSize: 16,
    fontWeight: '600',
  },
  uncheckedText: {
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  setDetails: {
    color: '#9CA3AF',
    fontSize: 13,
    marginTop: 3,
  },
  deleteButton: {
    padding: 8,
  },
  deleteText: {
    color: '#EF4444',
    fontSize: 16,
    fontWeight: '700',
  },
});