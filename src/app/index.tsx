import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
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
import { getTodayDateKey, loadSets, LoggedSet, saveSets } from '../../utils/storage';

const REST_PRESETS = [60, 90, 120];
const EXERCISE_PRESETS = [
  'Bench Press',
  'Squat',
  'Deadlift',
  'Overhead Press',
  'Barbell Row',
  'Pull-Ups',
];
const STANDARD_PLATES = [45, 35, 25, 10, 5, 2.5];
const BARBELL_WEIGHT = 45;

function roundToNearest5(value: number): number {
  return Math.max(BARBELL_WEIGHT, Math.round(value / 5) * 5);
}

function calculatePlatesPerSide(totalWeight: number): {
  plates: { weight: number; count: number }[];
  remainder: number;
  achievableWeight: number;
} {
  if (totalWeight <= BARBELL_WEIGHT) {
    return { plates: [], remainder: 0, achievableWeight: BARBELL_WEIGHT };
  }

  let perSide = (totalWeight - BARBELL_WEIGHT) / 2;
  const plates: { weight: number; count: number }[] = [];

  for (const plate of STANDARD_PLATES) {
    const count = Math.floor(perSide / plate);
    if (count > 0) {
      plates.push({ weight: plate, count });
      perSide = Math.round((perSide - count * plate) * 100) / 100;
    }
  }

  const loadedPerSide = plates.reduce((sum, p) => sum + p.weight * p.count, 0);
  return {
    plates,
    remainder: perSide * 2,
    achievableWeight: BARBELL_WEIGHT + loadedPerSide * 2,
  };
}

export default function WorkoutLoggerScreen() {
  useKeepAwake(); // Prevent screen from sleeping during workouts
  const { presetExercise } = useLocalSearchParams<{ presetExercise?: string }>();

  const [exercise, setExercise] = useState('');
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [sets, setSets] = useState<LoggedSet[]>([]);

  // Rest timer state
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerActive, setTimerActive] = useState(false);

  // Plate calculator modal state
  const [plateModalVisible, setPlateModalVisible] = useState(false);
  const [calcTargetWeight, setCalcTargetWeight] = useState('135');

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

  // Find most recent logged set matching the current exercise input
  const lastMatchingSet = useMemo(() => {
    const query = exercise.trim().toLowerCase();
    if (!query) return null;
    return sets.find((s) => s.exercise.trim().toLowerCase() === query) || null;
  }, [exercise, sets]);

  const plateBreakdown = useMemo(() => {
    const numeric = parseFloat(calcTargetWeight) || 0;
    return calculatePlatesPerSide(numeric);
  }, [calcTargetWeight]);

  const openPlateCalculator = () => {
    const current = parseFloat(weight);
    if (!isNaN(current) && current > 0) {
      setCalcTargetWeight(String(current));
    } else if (lastMatchingSet && parseFloat(lastMatchingSet.weight) > 0) {
      setCalcTargetWeight(lastMatchingSet.weight);
    }
    setPlateModalVisible(true);
  };

  const applyCalculatedWeight = () => {
    setWeight(String(plateBreakdown.achievableWeight));
    setPlateModalVisible(false);
  };

  const applyOverloadWeight = (delta: number) => {
    if (!lastMatchingSet) return;
    const prevWeight = parseFloat(lastMatchingSet.weight) || 0;
    setWeight(String(prevWeight + delta));
    if (!reps && lastMatchingSet.reps) {
      setReps(lastMatchingSet.reps);
    }
  };

  const handleGenerateWarmup = async () => {
    const trimmedExercise = exercise.trim();
    const workingWeight = parseFloat(weight);

    if (!trimmedExercise) {
      Alert.alert('Missing Exercise', 'Select or enter an exercise name first.');
      return;
    }
    if (isNaN(workingWeight) || workingWeight <= BARBELL_WEIGHT) {
      Alert.alert(
        'Enter Working Weight',
        `Enter a working weight above ${BARBELL_WEIGHT} lbs to generate ramp-up sets.`
      );
      return;
    }

    const now = Date.now();
    const timeLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const todayKey = getTodayDateKey();

    const stages = [
      { weight: BARBELL_WEIGHT, reps: '10' },
      { weight: roundToNearest5(workingWeight * 0.5), reps: '8' },
      { weight: roundToNearest5(workingWeight * 0.7), reps: '5' },
      { weight: roundToNearest5(workingWeight * 0.85), reps: '2' },
    ];

    // Deduplicate adjacent identical weights for lighter working sets (e.g., 95 lbs)
    const uniqueStages = stages.filter(
      (stage, index, arr) => index === 0 || stage.weight !== arr[index - 1].weight
    );

    const warmupSets: LoggedSet[] = uniqueStages
      .map((stage, idx) => ({
        id: `${now}_wu_${idx}`,
        exercise: `${trimmedExercise} (Warm-up)`,
        weight: String(stage.weight),
        reps: stage.reps,
        completed: false,
        timestamp: timeLabel,
        dateKey: todayKey,
      }))
      .reverse();

    const updated = [...warmupSets, ...sets];
    setSets(updated);
    await saveSets(updated);
  };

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
      dateKey: getTodayDateKey(),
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
          <View style={styles.formHeaderRow}>
            <Text style={styles.sectionTitle}>Log a Set</Text>
            <View style={styles.utilityRow}>
              <Pressable style={styles.warmupTrigger} onPress={handleGenerateWarmup}>
                <Text style={styles.warmupTriggerText}>Warm-Up</Text>
              </Pressable>
              <Pressable style={styles.plateCalcTrigger} onPress={openPlateCalculator}>
                <Text style={styles.plateCalcTriggerText}>Plate Calc</Text>
              </Pressable>
            </View>
          </View>

          {/* Quick-Select Exercise Chips */}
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

          {/* Progressive Overload Last-Set Banner */}
          {lastMatchingSet && (
            <View style={styles.overloadBanner}>
              <Text style={styles.overloadText}>
                Last:{' '}
                <Text style={styles.overloadBold}>
                  {lastMatchingSet.weight} lbs × {lastMatchingSet.reps}
                </Text>
              </Text>
              <View style={styles.overloadActions}>
                <Pressable
                  style={styles.overloadChip}
                  onPress={() => applyOverloadWeight(0)}
                >
                  <Text style={styles.overloadChipText}>Match</Text>
                </Pressable>
                <Pressable
                  style={[styles.overloadChip, styles.overloadChipBoost]}
                  onPress={() => applyOverloadWeight(5)}
                >
                  <Text style={styles.overloadChipBoostText}>+5 lbs</Text>
                </Pressable>
              </View>
            </View>
          )}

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

        {/* Barbell Plate Calculator Modal */}
        <Modal
          visible={plateModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setPlateModalVisible(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Barbell Plate Calculator</Text>
                <Pressable onPress={() => setPlateModalVisible(false)}>
                  <Text style={styles.modalClose}>✕</Text>
                </Pressable>
              </View>

              <Text style={styles.modalSubtitle}>
                Standard {BARBELL_WEIGHT} lb Olympic barbell • Plates shown per side
              </Text>

              <TextInput
                style={styles.modalInput}
                placeholder="Target Total Weight (lbs)"
                placeholderTextColor="#888"
                keyboardType="numeric"
                value={calcTargetWeight}
                onChangeText={setCalcTargetWeight}
              />

              <View style={styles.plateResultBox}>
                {parseFloat(calcTargetWeight) < BARBELL_WEIGHT ? (
                  <Text style={styles.plateEmptyText}>
                    Enter at least {BARBELL_WEIGHT} lbs (empty bar weight).
                  </Text>
                ) : plateBreakdown.plates.length === 0 ? (
                  <Text style={styles.plateEmptyText}>
                    Empty {BARBELL_WEIGHT} lb bar (no plates needed).
                  </Text>
                ) : (
                  <>
                    <Text style={styles.perSideHeader}>Load on EACH side:</Text>
                    <View style={styles.plateBadgesRow}>
                      {plateBreakdown.plates.map((p) => (
                        <View key={p.weight} style={styles.plateBadge}>
                          <Text style={styles.plateBadgeCount}>{p.count}×</Text>
                          <Text style={styles.plateBadgeWeight}>{p.weight} lb</Text>
                        </View>
                      ))}
                    </View>
                    {plateBreakdown.remainder > 0 && (
                      <Text style={styles.remainderNote}>
                        Closest loadable weight: {plateBreakdown.achievableWeight} lbs
                      </Text>
                    )}
                  </>
                )}
              </View>

              <Pressable style={styles.applyWeightButton} onPress={applyCalculatedWeight}>
                <Text style={styles.applyWeightText}>
                  Use {plateBreakdown.achievableWeight} lbs in Logger
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>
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
  formHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    color: '#F9FAFB',
    fontSize: 16,
    fontWeight: '700',
  },
  utilityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  warmupTrigger: {
    backgroundColor: '#2A2A2A',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  warmupTriggerText: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '700',
  },
  plateCalcTrigger: {
    backgroundColor: '#2A2A2A',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  plateCalcTriggerText: {
    color: '#60A5FA',
    fontSize: 12,
    fontWeight: '700',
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
  overloadBanner: {
    backgroundColor: '#172554',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1E40AF',
  },
  overloadText: {
    color: '#BFDBFE',
    fontSize: 13,
  },
  overloadBold: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  overloadActions: {
    flexDirection: 'row',
    gap: 6,
  },
  overloadChip: {
    backgroundColor: '#1E3A8A',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  overloadChipText: {
    color: '#DBEAFE',
    fontSize: 12,
    fontWeight: '600',
  },
  overloadChipBoost: {
    backgroundColor: '#16A34A',
  },
  overloadChipBoostText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#333',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    color: '#F9FAFB',
    fontSize: 18,
    fontWeight: '800',
  },
  modalClose: {
    color: '#9CA3AF',
    fontSize: 18,
    padding: 4,
  },
  modalSubtitle: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 4,
    marginBottom: 12,
  },
  modalInput: {
    backgroundColor: '#2A2A2A',
    color: '#FFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  plateResultBox: {
    backgroundColor: '#141414',
    borderRadius: 10,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  perSideHeader: {
    color: '#D1D5DB',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  plateBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  plateBadge: {
    backgroundColor: '#1D4ED8',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  plateBadgeCount: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '700',
  },
  plateBadgeWeight: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  plateEmptyText: {
    color: '#9CA3AF',
    fontSize: 13,
  },
  remainderNote: {
    color: '#F59E0B',
    fontSize: 12,
    marginTop: 8,
  },
  applyWeightButton: {
    backgroundColor: '#16A34A',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  applyWeightText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});