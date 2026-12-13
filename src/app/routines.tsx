import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
// Change to '../../../utils/storage' if this file is inside src/app/(tabs)/routines.tsx
import {
  loadCustomRoutines,
  RoutineExercise,
  RoutineTemplate,
  saveCustomRoutines,
} from '../../utils/storage';

const DEFAULT_ROUTINES: RoutineTemplate[] = [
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
  const [customRoutines, setCustomRoutines] = useState<RoutineTemplate[]>([]);
  const [selectedId, setSelectedId] = useState<string>('push');

  // New routine modal state
  const [builderVisible, setBuilderVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newFocus, setNewFocus] = useState('');
  const [draftExercises, setDraftExercises] = useState<RoutineExercise[]>([]);

  // Draft exercise fields inside modal
  const [exName, setExName] = useState('');
  const [exSets, setExSets] = useState('3');
  const [exReps, setExReps] = useState('8-10');
  const [exRest, setExRest] = useState('90');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const saved = await loadCustomRoutines();
        if (active) setCustomRoutines(saved);
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  const allRoutines = [...DEFAULT_ROUTINES, ...customRoutines];
  const activeRoutine =
    allRoutines.find((r) => r.id === selectedId) || allRoutines[0];

  const handleLoadExercise = (exerciseName: string) => {
    router.push({
      pathname: '/',
      params: { presetExercise: exerciseName },
    });
  };

  const handleAddDraftExercise = () => {
    const trimmed = exName.trim();
    if (!trimmed) {
      Alert.alert('Missing Exercise', 'Enter an exercise name to add to this routine.');
      return;
    }

    const setsLabel = `${exSets.trim() || '3'} sets`;
    const repsLabel = `${exReps.trim() || '8-10'} reps`;
    const restNum = parseInt(exRest, 10) || 90;

    setDraftExercises((prev) => [
      ...prev,
      {
        name: trimmed,
        targetSets: setsLabel,
        targetReps: repsLabel,
        restSeconds: restNum,
      },
    ]);
    setExName('');
  };

  const handleRemoveDraftExercise = (index: number) => {
    setDraftExercises((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveNewRoutine = async () => {
    const title = newTitle.trim();
    if (!title) {
      Alert.alert('Missing Name', 'Give your routine a title (e.g., Upper Body).');
      return;
    }
    if (draftExercises.length === 0) {
      Alert.alert('No Exercises', 'Add at least one exercise before saving.');
      return;
    }

    const created: RoutineTemplate = {
      id: `custom_${Date.now()}`,
      title,
      focus: newFocus.trim() || 'Custom Workout Split',
      isCustom: true,
      exercises: draftExercises,
    };

    const updated = [...customRoutines, created];
    setCustomRoutines(updated);
    await saveCustomRoutines(updated);

    setSelectedId(created.id);
    setNewTitle('');
    setNewFocus('');
    setDraftExercises([]);
    setBuilderVisible(false);
  };

  const handleDeleteCustomRoutine = (routine: RoutineTemplate) => {
    Alert.alert(
      'Delete Routine',
      `Remove "${routine.title}" from your saved routines?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const updated = customRoutines.filter((r) => r.id !== routine.id);
            setCustomRoutines(updated);
            await saveCustomRoutines(updated);
            setSelectedId('push');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.screenTitle}>Workout Splits</Text>
            <Text style={styles.screenSubtitle}>
              Tap any movement to load it into the logger.
            </Text>
          </View>
          <Pressable
            style={styles.newRoutineButton}
            onPress={() => setBuilderVisible(true)}
          >
            <Text style={styles.newRoutineButtonText}>+ New</Text>
          </Pressable>
        </View>

        {/* Horizontal Split Selector Pills */}
        <View style={styles.pillsWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabRow}
          >
            {allRoutines.map((routine) => {
              const active = routine.id === activeRoutine.id;
              return (
                <Pressable
                  key={routine.id}
                  style={[styles.splitPill, active && styles.splitPillActive]}
                  onPress={() => setSelectedId(routine.id)}
                >
                  <Text
                    style={[
                      styles.splitPillText,
                      active && styles.splitPillTextActive,
                    ]}
                  >
                    {routine.title}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Active Routine Banner */}
        <View style={styles.focusBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.focusTitle}>{activeRoutine.title}</Text>
            <Text style={styles.focusSubtitle}>{activeRoutine.focus}</Text>
          </View>
          {activeRoutine.isCustom && (
            <Pressable
              style={styles.deleteRoutineBtn}
              onPress={() => handleDeleteCustomRoutine(activeRoutine)}
            >
              <Text style={styles.deleteRoutineText}>Delete</Text>
            </Pressable>
          )}
        </View>

        {/* Exercises List */}
        <ScrollView contentContainerStyle={styles.listContent}>
          {activeRoutine.exercises.map((item, index) => (
            <View key={`${item.name}-${index}`} style={styles.exerciseCard}>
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

        {/* Create Custom Routine Modal */}
        <Modal
          visible={builderVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setBuilderVisible(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Create Custom Routine</Text>
                <Pressable onPress={() => setBuilderVisible(false)}>
                  <Text style={styles.modalClose}>✕</Text>
                </Pressable>
              </View>

              <ScrollView style={styles.modalScroll}>
                <TextInput
                  style={styles.input}
                  placeholder="Routine Name (e.g., Upper Body)"
                  placeholderTextColor="#888"
                  value={newTitle}
                  onChangeText={setNewTitle}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Target Focus (e.g., Chest, Back & Arms)"
                  placeholderTextColor="#888"
                  value={newFocus}
                  onChangeText={setNewFocus}
                />

                <Text style={styles.subHeader}>Add Exercises</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Exercise Name (e.g., Dumbbell Bench)"
                  placeholderTextColor="#888"
                  value={exName}
                  onChangeText={setExName}
                />
                <View style={styles.tripleRow}>
                  <TextInput
                    style={[styles.input, styles.thirdInput]}
                    placeholder="Sets (3)"
                    placeholderTextColor="#888"
                    keyboardType="numeric"
                    value={exSets}
                    onChangeText={setExSets}
                  />
                  <TextInput
                    style={[styles.input, styles.thirdInput]}
                    placeholder="Reps (8-10)"
                    placeholderTextColor="#888"
                    value={exReps}
                    onChangeText={setExReps}
                  />
                  <TextInput
                    style={[styles.input, styles.thirdInput]}
                    placeholder="Rest sec"
                    placeholderTextColor="#888"
                    keyboardType="numeric"
                    value={exRest}
                    onChangeText={setExRest}
                  />
                </View>

                <Pressable
                  style={styles.addExerciseBtn}
                  onPress={handleAddDraftExercise}
                >
                  <Text style={styles.addExerciseBtnText}>
                    + Add Movement to Routine
                  </Text>
                </Pressable>

                {/* Preview Draft Movements */}
                {draftExercises.map((ex, idx) => (
                  <View key={`${ex.name}-${idx}`} style={styles.draftRow}>
                    <View>
                      <Text style={styles.draftName}>{ex.name}</Text>
                      <Text style={styles.draftMeta}>
                        {ex.targetSets} • {ex.targetReps} • {ex.restSeconds}s
                      </Text>
                    </View>
                    <Pressable onPress={() => handleRemoveDraftExercise(idx)}>
                      <Text style={styles.removeDraftText}>✕</Text>
                    </Pressable>
                  </View>
                ))}
              </ScrollView>

              <Pressable
                style={styles.saveRoutineBtn}
                onPress={handleSaveNewRoutine}
              >
                <Text style={styles.saveRoutineBtnText}>
                  Save Routine ({draftExercises.length} exercises)
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  screenTitle: {
    color: '#F9FAFB',
    fontSize: 22,
    fontWeight: '800',
  },
  screenSubtitle: {
    color: '#9CA3AF',
    fontSize: 13,
    marginTop: 2,
  },
  newRoutineButton: {
    backgroundColor: '#16A34A',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  newRoutineButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  pillsWrapper: {
    marginBottom: 12,
  },
  tabRow: {
    gap: 8,
  },
  splitPill: {
    backgroundColor: '#1E1E1E',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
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
    fontSize: 13,
  },
  splitPillTextActive: {
    color: '#FFFFFF',
  },
  focusBanner: {
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  deleteRoutineBtn: {
    backgroundColor: '#2A1818',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  deleteRoutineText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '700',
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  modalCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 14,
    padding: 16,
    maxHeight: '85%',
    borderWidth: 1,
    borderColor: '#333',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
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
  modalScroll: {
    marginBottom: 12,
  },
  subHeader: {
    color: '#D1D5DB',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#2A2A2A',
    color: '#FFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    marginBottom: 8,
  },
  tripleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  thirdInput: {
    flex: 1,
  },
  addExerciseBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  addExerciseBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  draftRow: {
    backgroundColor: '#141414',
    borderRadius: 8,
    padding: 10,
    marginBottom: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  draftName: {
    color: '#F3F4F6',
    fontSize: 14,
    fontWeight: '600',
  },
  draftMeta: {
    color: '#9CA3AF',
    fontSize: 12,
  },
  removeDraftText: {
    color: '#EF4444',
    fontSize: 15,
    fontWeight: '700',
    paddingHorizontal: 6,
  },
  saveRoutineBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveRoutineBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});