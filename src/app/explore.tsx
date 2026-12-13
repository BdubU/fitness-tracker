import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
// Change to '../../../utils/storage' if this file is inside src/app/(tabs)/explore.tsx
import {
  BodyMetric,
  clearAllSets,
  generateWorkoutCSV,
  getTodayDateKey,
  loadBodyMetrics,
  loadSets,
  LoggedSet,
  saveBodyMetrics,
} from '../../utils/storage';

interface PersonalRecord {
  exercise: string;
  maxWeight: number;
  bestRepsAtMax: number;
  estimated1RM: number;
  totalSets: number;
}

interface DaySession {
  dateKey: string;
  totalSets: number;
  totalVolume: number;
  exercises: string[];
}

export default function StatsAndAnalyticsScreen() {
  const [sets, setSets] = useState<LoggedSet[]>([]);
  const [metrics, setMetrics] = useState<BodyMetric[]>([]);
  const [bodyweightInput, setBodyweightInput] = useState('');
  const [waistInput, setWaistInput] = useState('');
  const [exporting, setExporting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const [savedSets, savedMetrics] = await Promise.all([
          loadSets(),
          loadBodyMetrics(),
        ]);
        if (active) {
          setSets(savedSets);
          setMetrics(savedMetrics);
        }
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  const handleLogMetric = async () => {
    const bw = bodyweightInput.trim();
    const waist = waistInput.trim();

    if (!bw && !waist) {
      Alert.alert('Missing Entry', 'Enter your bodyweight, waist measurement, or both.');
      return;
    }

    const newEntry: BodyMetric = {
      id: Date.now().toString(),
      dateKey: getTodayDateKey(),
      bodyweight: bw,
      waist: waist,
    };

    const updated = [newEntry, ...metrics];
    setMetrics(updated);
    await saveBodyMetrics(updated);
    setBodyweightInput('');
    setWaistInput('');
  };

  const handleDeleteMetric = async (id: string) => {
    const updated = metrics.filter((m) => m.id !== id);
    setMetrics(updated);
    await saveBodyMetrics(updated);
  };

  const { totalVolume, totalCompletedSets, records, sessions, setsByDate } = useMemo(() => {
    let volume = 0;
    let completedCount = 0;
    const prMap = new Map<string, PersonalRecord>();
    const sessionMap = new Map<string, { sets: number; volume: number; exSet: Set<string> }>();
    const dateCounts = new Map<string, number>();

    for (const item of sets) {
      if (!item.completed) continue;

      const weightNum = parseFloat(item.weight) || 0;
      const repsNum = parseInt(item.reps, 10) || 0;
      const setVol = weightNum * repsNum;
      const dKey = item.dateKey || getTodayDateKey();

      volume += setVol;
      completedCount += 1;
      dateCounts.set(dKey, (dateCounts.get(dKey) || 0) + 1);

      const existingSession = sessionMap.get(dKey);
      if (!existingSession) {
        sessionMap.set(dKey, {
          sets: 1,
          volume: setVol,
          exSet: new Set([item.exercise.trim()]),
        });
      } else {
        existingSession.sets += 1;
        existingSession.volume += setVol;
        existingSession.exSet.add(item.exercise.trim());
      }

      const key = item.exercise.trim().toLowerCase();
      const e1rm = repsNum > 1 ? Math.round(weightNum * (1 + repsNum / 30)) : weightNum;
      const existingPr = prMap.get(key);

      if (!existingPr) {
        prMap.set(key, {
          exercise: item.exercise.trim(),
          maxWeight: weightNum,
          bestRepsAtMax: repsNum,
          estimated1RM: e1rm,
          totalSets: 1,
        });
      } else {
        existingPr.totalSets += 1;
        if (e1rm > existingPr.estimated1RM) {
          existingPr.estimated1RM = e1rm;
        }
        if (
          weightNum > existingPr.maxWeight ||
          (weightNum === existingPr.maxWeight && repsNum > existingPr.bestRepsAtMax)
        ) {
          existingPr.maxWeight = weightNum;
          existingPr.bestRepsAtMax = repsNum;
        }
      }
    }

    const sortedRecords = Array.from(prMap.values()).sort(
      (a, b) => b.maxWeight - a.maxWeight
    );

    const sortedSessions: DaySession[] = Array.from(sessionMap.entries())
      .map(([dateKey, data]) => ({
        dateKey,
        totalSets: data.sets,
        totalVolume: data.volume,
        exercises: Array.from(data.exSet),
      }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

    return {
      totalVolume: volume,
      totalCompletedSets: completedCount,
      records: sortedRecords,
      sessions: sortedSessions,
      setsByDate: dateCounts,
    };
  }, [sets]);

  const heatmapDays = useMemo(() => {
    const days: { dateKey: string; count: number; dayNum: number }[] = [];
    const today = new Date();
    for (let i = 27; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      days.push({
        dateKey: key,
        count: setsByDate.get(key) || 0,
        dayNum: d.getDate(),
      });
    }
    return days;
  }, [setsByDate]);

  const handleExportCSV = async () => {
    if (sets.length === 0 && metrics.length === 0) {
      Alert.alert('No Data', 'Log at least one set or body measurement before exporting.');
      return;
    }

    try {
      setExporting(true);
      const csvContent = generateWorkoutCSV(sets, metrics);
      await Share.share({
        title: `workout-history-${getTodayDateKey()}.csv`,
        message: csvContent,
      });
    } catch (error) {
      Alert.alert('Export Failed', 'Could not share workout data.');
      console.error(error);
    } finally {
      setExporting(false);
    }
  };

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

  const getHeatmapColor = (count: number) => {
    if (count === 0) return '#252525';
    if (count <= 4) return '#14532D';
    if (count <= 10) return '#16A34A';
    return '#22C55E';
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Top Action Bar */}
        <View style={styles.headerRow}>
          <Text style={styles.screenTitle}>Stats & Backup</Text>
          <View style={styles.actionButtons}>
            <Pressable
              onPress={handleExportCSV}
              disabled={exporting}
              style={styles.exportButton}
            >
              <Text style={styles.exportText}>
                {exporting ? 'Sharing...' : 'Export CSV'}
              </Text>
            </Pressable>
            {sets.length > 0 && (
              <Pressable onPress={handleClearHistory} style={styles.clearButton}>
                <Text style={styles.clearText}>Clear</Text>
              </Pressable>
            )}
          </View>
        </View>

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

        {/* Bodyweight & Measurements Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionTitle}>Bodyweight & Measurements</Text>
            {metrics.length > 0 && metrics[0].bodyweight ? (
              <Text style={styles.latestBadge}>Latest: {metrics[0].bodyweight} lbs</Text>
            ) : null}
          </View>

          <View style={styles.metricInputRow}>
            <TextInput
              style={styles.metricInput}
              placeholder="Weight (lbs)"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={bodyweightInput}
              onChangeText={setBodyweightInput}
            />
            <TextInput
              style={styles.metricInput}
              placeholder="Waist (in)"
              placeholderTextColor="#888"
              keyboardType="numeric"
              value={waistInput}
              onChangeText={setWaistInput}
            />
            <Pressable style={styles.logMetricButton} onPress={handleLogMetric}>
              <Text style={styles.logMetricText}>Save</Text>
            </Pressable>
          </View>

          {metrics.slice(0, 5).map((m) => (
            <View key={m.id} style={styles.metricHistoryRow}>
              <Text style={styles.metricDate}>{m.dateKey}</Text>
              <Text style={styles.metricValues}>
                {m.bodyweight ? `${m.bodyweight} lbs` : ''}
                {m.bodyweight && m.waist ? '  •  ' : ''}
                {m.waist ? `${m.waist}" waist` : ''}
              </Text>
              <Pressable onPress={() => handleDeleteMetric(m.id)}>
                <Text style={styles.deleteMetricText}>✕</Text>
              </Pressable>
            </View>
          ))}
        </View>

        {/* 28-Day Consistency Heatmap */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionTitle}>28-Day Consistency</Text>
            <Text style={styles.subtleText}>Sets / Day</Text>
          </View>
          <View style={styles.heatmapGrid}>
            {heatmapDays.map((day) => (
              <View
                key={day.dateKey}
                style={[styles.heatCell, { backgroundColor: getHeatmapColor(day.count) }]}
              >
                <Text style={styles.heatCellText}>{day.dayNum}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Personal Records + Est 1RM */}
        <Text style={styles.sectionTitleMargin}>Personal Records ({records.length})</Text>
        {records.length === 0 ? (
          <Text style={styles.emptyText}>No completed sets yet.</Text>
        ) : (
          records.map((item) => (
            <View key={item.exercise.toLowerCase()} style={styles.rowCard}>
              <View>
                <Text style={styles.rowTitle}>{item.exercise}</Text>
                <Text style={styles.rowSubtext}>
                  {item.totalSets} {item.totalSets === 1 ? 'set' : 'sets'} • Est. 1RM:{' '}
                  {item.estimated1RM} lbs
                </Text>
              </View>
              <View style={styles.badgeRight}>
                <Text style={styles.prWeight}>{item.maxWeight} lbs</Text>
                <Text style={styles.prReps}>× {item.bestRepsAtMax} reps</Text>
              </View>
            </View>
          ))
        )}

        {/* Session History Grouped by Date */}
        <Text style={styles.sectionTitleMargin}>Sessions by Date ({sessions.length})</Text>
        {sessions.length === 0 ? (
          <Text style={styles.emptyText}>Logged workouts will group by date here.</Text>
        ) : (
          sessions.map((session) => (
            <View key={session.dateKey} style={styles.rowCard}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.rowTitle}>{session.dateKey}</Text>
                <Text style={styles.rowSubtext} numberOfLines={1}>
                  {session.exercises.join(', ')}
                </Text>
              </View>
              <View style={styles.badgeRight}>
                <Text style={styles.sessionVol}>
                  {session.totalVolume.toLocaleString()} lbs
                </Text>
                <Text style={styles.prReps}>{session.totalSets} sets</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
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
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  screenTitle: {
    color: '#F9FAFB',
    fontSize: 22,
    fontWeight: '800',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  exportButton: {
    backgroundColor: '#1D4ED8',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  exportText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  clearButton: {
    backgroundColor: '#2A1818',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  clearText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '700',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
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
    fontSize: 21,
    fontWeight: '800',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#2C2C2C',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    color: '#F9FAFB',
    fontSize: 15,
    fontWeight: '700',
  },
  latestBadge: {
    color: '#22C55E',
    fontSize: 12,
    fontWeight: '700',
  },
  metricInputRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  metricInput: {
    flex: 1,
    backgroundColor: '#2A2A2A',
    color: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
  },
  logMetricButton: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logMetricText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  metricHistoryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#2A2A2A',
  },
  metricDate: {
    color: '#9CA3AF',
    fontSize: 12,
  },
  metricValues: {
    color: '#F3F4F6',
    fontSize: 13,
    fontWeight: '600',
  },
  deleteMetricText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  sectionTitleMargin: {
    color: '#F9FAFB',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 10,
  },
  subtleText: {
    color: '#9CA3AF',
    fontSize: 12,
  },
  heatmapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  heatCell: {
    width: '12.5%',
    aspectRatio: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heatCellText: {
    color: '#E5E7EB',
    fontSize: 11,
    fontWeight: '600',
  },
  emptyText: {
    color: '#6B7280',
    fontSize: 13,
    marginBottom: 12,
  },
  rowCard: {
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
  rowTitle: {
    color: '#F9FAFB',
    fontSize: 15,
    fontWeight: '600',
  },
  rowSubtext: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 3,
  },
  badgeRight: {
    alignItems: 'flex-end',
  },
  prWeight: {
    color: '#22C55E',
    fontSize: 15,
    fontWeight: '800',
  },
  sessionVol: {
    color: '#60A5FA',
    fontSize: 15,
    fontWeight: '800',
  },
  prReps: {
    color: '#D1D5DB',
    fontSize: 12,
    marginTop: 2,
  },
});