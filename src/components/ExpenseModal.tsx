import { Ionicons } from '@expo/vector-icons';
import React, { type ComponentProps, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  formatCurrency,
  formatLocalDateTime,
  formatShortDateTime,
  parseLocalDateTime,
} from '../domain/dates';
import { useTheme, withAlpha } from '../theme/themes';
import type { Category, Expense, ExpenseSource } from '../types/models';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface ExpenseModalProps {
  visible: boolean;
  categories: Category[];
  editingExpense: Expense | null;
  weeklyAvailable: number;
  savingsBalance: number;
  defaultSpentAt?: string;
  onClose: () => void;
  onSave: (input: {
    id?: string;
    amount: number;
    categoryId: string;
    source: ExpenseSource;
    note: string | null;
    spentAt: string;
  }) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function ExpenseModal(props: ExpenseModalProps) {
  return (
    <Modal
      visible={props.visible}
      animationType="slide"
      transparent
      onRequestClose={props.onClose}
    >
      {props.visible ? <ExpenseModalBody {...props} /> : null}
    </Modal>
  );
}

function ExpenseModalBody({
  categories,
  editingExpense,
  weeklyAvailable,
  savingsBalance,
  defaultSpentAt,
  onClose,
  onSave,
  onDelete,
}: ExpenseModalProps) {
  const { theme } = useTheme();
  const [amountText, setAmountText] = useState(
    editingExpense ? String(editingExpense.amount) : ''
  );
  const [categoryId, setCategoryId] = useState(
    editingExpense ? editingExpense.categoryId : (categories[0]?.id ?? '')
  );
  const [source, setSource] = useState<ExpenseSource>(
    editingExpense ? editingExpense.source : 'weekly'
  );
  const [note, setNote] = useState(editingExpense?.note ?? '');
  const [spentAt, setSpentAt] = useState(
    editingExpense?.spentAt ?? defaultSpentAt ?? formatLocalDateTime(new Date())
  );
  const [submitting, setSubmitting] = useState(false);

  const parsedAmount = Number(amountText.replace(',', '.'));
  const validAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const effectiveSavingsAvailable =
    editingExpense && editingExpense.source === 'savings'
      ? savingsBalance + editingExpense.amount
      : savingsBalance;
  const savingsWouldBeNegative =
    source === 'savings' &&
    validAmount &&
    effectiveSavingsAvailable - parsedAmount < 0;

  function shiftDays(delta: number) {
    const d = parseLocalDateTime(spentAt);
    d.setDate(d.getDate() + delta);
    setSpentAt(formatLocalDateTime(d));
  }

  function resetToday() {
    setSpentAt(formatLocalDateTime(new Date()));
  }

  async function handleSave() {
    if (!validAmount) {
      Alert.alert('Monto inválido', 'Ingresa una cantidad mayor a 0.');
      return;
    }
    if (!categoryId) {
      Alert.alert('Categoría requerida', 'Selecciona una categoría.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        id: editingExpense?.id,
        amount: parsedAmount,
        categoryId,
        source,
        note: note.trim() ? note.trim() : null,
        spentAt,
      });
      onClose();
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'No se pudo guardar el gasto.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  function confirmDelete() {
    if (!editingExpense || !onDelete) return;
    Alert.alert(
      'Eliminar gasto',
      '¿Seguro que deseas eliminar este gasto?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            setSubmitting(true);
            try {
              await onDelete(editingExpense.id);
              onClose();
            } finally {
              setSubmitting(false);
            }
          },
        },
      ]
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.backdrop}
    >
      <Pressable style={styles.backdropTouch} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.text }]}>
            {editingExpense ? 'Editar gasto' : 'Nuevo gasto'}
          </Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={24} color={theme.textSecondary} />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollBody}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              styles.amountBox,
              { backgroundColor: theme.surfaceMuted, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.currencySign, { color: theme.textSecondary }]}>
              $
            </Text>
            <TextInput
              value={amountText}
              onChangeText={setAmountText}
              placeholder="0"
              placeholderTextColor={theme.textMuted}
              keyboardType="decimal-pad"
              autoFocus={!editingExpense}
              style={[styles.amountInput, { color: theme.text }]}
            />
          </View>

          <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
            ¿De dónde sale el dinero?
          </Text>
          <View style={styles.sourceRow}>
            <Pressable
              onPress={() => setSource('weekly')}
              style={[
                styles.sourcePill,
                {
                  backgroundColor:
                    source === 'weekly'
                      ? theme.accentSoft
                      : theme.surfaceMuted,
                  borderColor:
                    source === 'weekly' ? theme.accent : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.sourceTitle,
                  {
                    color: source === 'weekly' ? theme.accent : theme.text,
                  },
                ]}
              >
                Semanal
              </Text>
              <Text style={[styles.sourceSub, { color: theme.textSecondary }]}>
                Disp. {formatCurrency(weeklyAvailable)}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setSource('savings')}
              style={[
                styles.sourcePill,
                {
                  backgroundColor:
                    source === 'savings'
                      ? theme.accentSoft
                      : theme.surfaceMuted,
                  borderColor:
                    source === 'savings' ? theme.accent : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.sourceTitle,
                  {
                    color: source === 'savings' ? theme.accent : theme.text,
                  },
                ]}
              >
                Ahorro
              </Text>
              <Text style={[styles.sourceSub, { color: theme.textSecondary }]}>
                Saldo {formatCurrency(savingsBalance)}
              </Text>
            </Pressable>
          </View>

          {savingsWouldBeNegative ? (
            <View
              style={[
                styles.warningBanner,
                { backgroundColor: theme.warningSoft },
              ]}
            >
              <Ionicons
                name="alert-circle-outline"
                size={16}
                color={theme.warning}
              />
              <Text style={[styles.warningText, { color: theme.warning }]}>
                Tu ahorro quedará en{' '}
                {formatCurrency(effectiveSavingsAvailable - parsedAmount)}, pero
                puedes registrarlo sin problema.
              </Text>
            </View>
          ) : null}

          <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
            Categoría
          </Text>
          <View style={styles.catGrid}>
            {categories.map((cat) => {
              const selected = cat.id === categoryId;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategoryId(cat.id)}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: selected
                        ? withAlpha(cat.color, theme.isDark ? 0.28 : 0.16)
                        : theme.surfaceMuted,
                      borderColor: selected ? cat.color : 'transparent',
                    },
                  ]}
                >
                  <Ionicons
                    name={cat.icon as IoniconName}
                    size={16}
                    color={cat.color}
                  />
                  <Text
                    style={[
                      styles.catText,
                      {
                        color: theme.text,
                        fontWeight: selected ? '700' : '500',
                      },
                    ]}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
            Nota (opcional)
          </Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Ej. Tacos, Uber, Farmacia"
            placeholderTextColor={theme.textMuted}
            style={[
              styles.noteInput,
              {
                backgroundColor: theme.surfaceMuted,
                borderColor: theme.border,
                color: theme.text,
              },
            ]}
          />

          <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
            Fecha
          </Text>
          <View
            style={[
              styles.dateRow,
              { backgroundColor: theme.surfaceMuted, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.dateText, { color: theme.text }]}>
              {formatShortDateTime(spentAt)}
            </Text>
            <View style={styles.dateActions}>
              <Pressable
                onPress={() => shiftDays(-1)}
                style={[styles.dateBtn, { backgroundColor: theme.surface }]}
              >
                <Text style={[styles.dateBtnText, { color: theme.text }]}>
                  -1d
                </Text>
              </Pressable>
              <Pressable
                onPress={resetToday}
                style={[styles.dateBtn, { backgroundColor: theme.surface }]}
              >
                <Text style={[styles.dateBtnText, { color: theme.accent }]}>
                  Hoy
                </Text>
              </Pressable>
              <Pressable
                onPress={() => shiftDays(1)}
                style={[styles.dateBtn, { backgroundColor: theme.surface }]}
              >
                <Text style={[styles.dateBtnText, { color: theme.text }]}>
                  +1d
                </Text>
              </Pressable>
            </View>
          </View>

          <Pressable
            onPress={handleSave}
            disabled={submitting}
            style={({ pressed }) => [
              styles.saveBtn,
              {
                backgroundColor: theme.accent,
                opacity: submitting || pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text style={[styles.saveBtnText, { color: theme.onAccent }]}>
              {editingExpense ? 'Guardar cambios' : 'Guardar gasto'}
            </Text>
          </Pressable>

          {editingExpense && onDelete ? (
            <Pressable
              onPress={confirmDelete}
              disabled={submitting}
              style={({ pressed }) => [
                styles.deleteBtn,
                {
                  backgroundColor: theme.dangerSoft,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Ionicons
                name="trash-outline"
                size={17}
                color={theme.danger}
              />
              <Text style={[styles.deleteBtnText, { color: theme.danger }]}>
                Eliminar gasto
              </Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  backdropTouch: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    maxHeight: '90%',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  scrollBody: {
    gap: 10,
    paddingBottom: 12,
  },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  currencySign: {
    fontSize: 28,
    fontWeight: '700',
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 32,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    padding: 0,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 4,
  },
  sourceRow: {
    flexDirection: 'row',
    gap: 10,
  },
  sourcePill: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  sourceTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  sourceSub: {
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    padding: 10,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  catText: {
    fontSize: 13,
  },
  noteInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dateText: {
    fontSize: 13,
    fontWeight: '600',
  },
  dateActions: {
    flexDirection: 'row',
    gap: 6,
  },
  dateBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  dateBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  saveBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    paddingVertical: 12,
  },
  deleteBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
