import { useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
// Change to '../../../utils/storage' if this file is inside src/app/(tabs)/explore.tsx
import { clearAllSets, loadSets, LoggedSet } from '../../utils/storage';

interface PersonalRecord {
  exercise: string;
  maxWeight: number;
  bestRepsAtMax: number;
  totalSets: number;
}

export default function StatsAndRecordsScreen() {
  const [sets, setSets] = useState<LoggedSet[]>([]);

  // Reload data every time you switch to this tab
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const saved = await loadSets();
        if (active) setSets(saved);
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  const { totalVolume, totalCompletedSets, records } = useMemo(() => {
    let volume = 0;
    let completedCount = 0;
    const prMap = new Map<string, PersonalRecord>();

    for (const item of sets) {
      if (!item.completed) continue;

      const weightNum = parseFloat(item.weight) || 0;
      const repsNum = parseInt(item.reps, 10) || 0;

      volume += weightNum * repsNum;
      completedCount += 1;

      const key = item.exercise.trim().toLowerCase();
      const existing = prMap.get(key);

      if (!existing) {
        prMap.set(key, {
          exercise: item.exercise.trim(),
          maxWeight: weightNum,
          bestRepsAtMax: repsNum,
          totalSets: 1,
        });
      } else {
        existing.totalSets += 1;
        if (
          weightNum > existing.maxWeight ||
          (weightNum === existing.maxWeight && repsNum > existing.bestRepsAtMax)
        ) {
          existing.maxWeight = weightNum;
          existing.bestRepsAtMax = repsNum;
        }
      }
    }

    const sortedRecords = Array.from(prMap.values()).sort(
      (a, b) => b.maxWeight - a.maxWeight
    );

    return {
      totalVolume: volume,
      totalCompletedSets: completedCount,
      records: sortedRecords,
    };
  }, [sets]);

  const handleClearHistory = () => {
    Alert.alert(
      'Clear All Workout Data',
      'This will permanently delete all logged sets and Personal Records.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            await clearAllSets();
            setSets([]);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Summary Cards */}
        <View style={styles.summaryRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>TOTAL VOLUME</Text>
            <Text style={styles.statValue}>{totalVolume.toLocaleString()} lbs</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>COMPLETED SETS</Text>
            <Text style={styles.statValue}>{totalCompletedSets}</Text>
          </View>
        </View>

        {/* Personal Records Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Personal Records ({records.length})</Text>
          {sets.length > 0 && (
            <Pressable onPress={handleClearHistory} style={styles.clearButton}>
              <Text style={styles.clearText}>Clear History</Text>
            </Pressable>
          )}
        </View>

        <FlatList
          data={records}
          keyExtractor={(item) => item.exercise.toLowerCase()}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              No completed sets yet. Log a workout on the first tab to see your Personal Records.
            </Text>
          }
          renderItem={({ item }) => (
            <View style={styles.prRow}>
              <View>
                <Text style={styles.prExercise}>{item.exercise}</Text>
                <Text style={styles.prSubtext}>
                  {item.totalSets} {item.totalSets === 1 ? 'set' : 'sets'} logged
                </Text>
              </View>
              <View style={styles.prBadge}>
                <Text style={styles.prWeight}>{item.maxWeight} lbs</Text>
                <Text style={styles.prReps}>× {item.bestRepsAtMax} reps</Text>
              </View>
            </View>
          )}
        />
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
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2C2C2C',
  },
  statLabel: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  statValue: {
    color: '#3B82F6',
    fontSize: 22,
    fontWeight: '800',
    marginTop: 4,
  },
  sectionHeader: {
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
  clearButton: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: '#2A1818',
  },
  clearText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: 24,
  },
  emptyText: {
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 28,
    fontSize: 14,
  },
  prRow: {
    backgroundColor: '#1E1E1E',
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  prExercise: {
    color: '#F9FAFB',
    fontSize: 16,
    fontWeight: '600',
  },
  prSubtext: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 3,
  },
  prBadge: {
    alignItems: 'flex-end',
  },
  prWeight: {
    color: '#22C55E',
    fontSize: 16,
    fontWeight: '800',
  },
  prReps: {
    color: '#D1D5DB',
    fontSize: 12,
    marginTop: 2,
  },
});