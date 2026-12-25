import React from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WorkoutSession } from '../types/models';
import { colors, radii } from '../theme/appleTheme';

interface WorkoutDetailModalProps {
  workout: WorkoutSession | null;
  onClose: () => void;
  onDelete?: (id: string) => void;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${`${d.getHours()}`.padStart(2, '0')}:${`${d.getMinutes()}`.padStart(2, '0')}`;
}

export const WorkoutDetailModal: React.FC<WorkoutDetailModalProps> = ({
  workout,
  onClose,
  onDelete,
}) => {
  if (!workout) return null;

  const mins = Math.max(1, Math.round(workout.durationSeconds / 60));

  const handleDelete = () => {
    if (!onDelete) return;
    Alert.alert('删除训练记录', '删除后无法恢复，确定删除本次训练吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          onDelete(workout.id);
          onClose();
        },
      },
    ]);
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>训练详情</Text>
          <TouchableOpacity onPress={onClose} style={styles.doneBtn}>
            <Text style={styles.doneBtnText}>完成</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>{workout.title}</Text>
          <Text style={styles.date}>{formatDateTime(workout.startedAt)}</Text>

          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statVal}>{mins} 分钟</Text>
              <Text style={styles.statLabel}>训练时长</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statVal}>{workout.totalVolumeKg.toLocaleString()} kg</Text>
              <Text style={styles.statLabel}>总容量</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statVal}>{workout.totalSets} 组</Text>
              <Text style={styles.statLabel}>完成组数</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statVal, workout.prCount > 0 && { color: colors.gold }]}>
                {workout.prCount}
              </Text>
              <Text style={styles.statLabel}>新 PR 纪录</Text>
            </View>
          </View>

          {workout.notes ? (
            <View style={styles.noteCard}>
              <Text style={styles.noteLabel}>训练笔记</Text>
              <Text style={styles.noteBody}>{workout.notes}</Text>
            </View>
          ) : null}

          {workout.exercises.map((ex) => (
            <View key={ex.id} style={styles.exCard}>
              <View style={styles.exHeader}>
                <Text style={styles.exName}>{ex.exerciseName}</Text>
                <View style={styles.groupPill}>
                  <Text style={styles.groupPillText}>{ex.muscleGroup}</Text>
                </View>
              </View>
              {ex.sets.map((s, idx) => (
                <View key={s.id} style={styles.setRow}>
                  <Text style={styles.setIndex}>第 {idx + 1} 组</Text>
                  <Text style={styles.setSpec}>
                    {s.weightKg} kg × {s.reps} 次
                  </Text>
                  <View style={styles.setRight}>
                    {s.isPR && (
                      <View style={styles.prBadge}>
                        <Ionicons name="trophy" size={11} color={colors.gold} />
                        <Text style={styles.prText}>PR</Text>
                      </View>
                    )}
                    <Text style={styles.setVol}>{Math.round(s.weightKg * s.reps)} kg</Text>
                  </View>
                </View>
              ))}
            </View>
          ))}

          {onDelete && (
            <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
              <Ionicons name="trash-outline" size={17} color={colors.red} />
              <Text style={styles.deleteBtnText}>删除这次训练记录</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.label,
  },
  doneBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  doneBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.blue,
  },
  content: {
    padding: 18,
    paddingBottom: 40,
    gap: 14,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.label,
  },
  date: {
    fontSize: 14,
    color: colors.secondaryLabel,
    marginTop: -8,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48%',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: 14,
  },
  statVal: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.label,
  },
  statLabel: {
    fontSize: 12,
    color: colors.tertiaryLabel,
    marginTop: 3,
  },
  noteCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: 14,
  },
  noteLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.tertiaryLabel,
    marginBottom: 4,
  },
  noteBody: {
    fontSize: 14,
    color: colors.label,
    lineHeight: 20,
  },
  exCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
  },
  exHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  exName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.label,
  },
  groupPill: {
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  groupPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.blue,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  setIndex: {
    fontSize: 13,
    color: colors.tertiaryLabel,
    width: 56,
  },
  setSpec: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.label,
    flex: 1,
  },
  setRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  prBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.goldSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  prText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.gold,
  },
  setVol: {
    fontSize: 13,
    color: colors.secondaryLabel,
    width: 60,
    textAlign: 'right',
  },
  deleteBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.redSoft,
    paddingVertical: 14,
    borderRadius: radii.md,
  },
  deleteBtnText: {
    color: colors.red,
    fontSize: 15,
    fontWeight: '600',
  },
});
