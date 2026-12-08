import { Ionicons } from '@expo/vector-icons';
import React, { type ComponentProps, useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppData } from '../context/AppDataContext';
import { useTheme, withAlpha } from '../theme/themes';
import type { Category } from '../types/models';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const ICON_OPTIONS: IoniconName[] = [
  'bus-outline',
  'cafe-outline',
  'cart-outline',
  'restaurant-outline',
  'moon-outline',
  'ice-cream-outline',
  'medkit-outline',
  'car-outline',
  'home-outline',
  'shirt-outline',
  'game-controller-outline',
  'gift-outline',
  'fitness-outline',
  'book-outline',
  'film-outline',
  'paw-outline',
  'airplane-outline',
  'pricetag-outline',
];

const COLOR_OPTIONS = [
  '#4F8EF7',
  '#F59E0B',
  '#10B981',
  '#EF6C4D',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#84CC16',
  '#F97316',
  '#64748B',
];

export default function CategoriesScreen() {
  const { theme } = useTheme();
  const { repo, refreshKey, refresh } = useAppData();

  const [categories, setCategories] = useState<Category[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>(ICON_OPTIONS[0]);
  const [color, setColor] = useState<string>(COLOR_OPTIONS[0]);

  useEffect(() => {
    if (!repo) return;
    let active = true;
    repo.listCategories(false).then((list) => {
      if (active) setCategories(list);
    });
    return () => {
      active = false;
    };
  }, [repo, refreshKey]);

  function openCreate() {
    setEditing(null);
    setName('');
    setIcon(ICON_OPTIONS[0]);
    setColor(COLOR_OPTIONS[0]);
    setModalOpen(true);
  }

  function openEdit(cat: Category) {
    setEditing(cat);
    setName(cat.name);
    setIcon(cat.icon);
    setColor(cat.color);
    setModalOpen(true);
  }

  async function handleSave() {
    if (!repo) return;
    if (!name.trim()) {
      Alert.alert('Nombre requerido', 'Escribe un nombre para la categoría.');
      return;
    }

    if (editing) {
      await repo.updateCategory(editing.id, { name: name.trim(), icon, color });
    } else {
      await repo.createCategory({ name: name.trim(), icon, color });
    }
    setModalOpen(false);
    refresh();
  }

  function handleDelete(cat: Category) {
    if (!repo) return;
    if (categories.length <= 1) {
      Alert.alert(
        'Mínimo una categoría',
        'Debes mantener al menos una categoría activa.'
      );
      return;
    }

    Alert.alert(
      'Quitar categoría',
      `¿Quitar "${cat.name}"? Si ya tiene gastos guardados, se archivará para no perder tu historial.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Quitar',
          style: 'destructive',
          onPress: async () => {
            await repo.deleteOrArchiveCategory(cat.id);
            refresh();
          },
        },
      ]
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          onPress={openCreate}
          style={({ pressed }) => [
            styles.newBtn,
            { backgroundColor: theme.accent, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Ionicons name="add" size={20} color={theme.onAccent} />
          <Text style={[styles.newBtnText, { color: theme.onAccent }]}>
            Nueva categoría
          </Text>
        </Pressable>

        <View
          style={[
            styles.listCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          {categories.map((cat, idx) => (
            <View
              key={cat.id}
              style={[
                styles.row,
                idx > 0 && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: theme.border,
                },
              ]}
            >
              <Pressable
                onPress={() => openEdit(cat)}
                style={styles.rowLeft}
              >
                <View
                  style={[
                    styles.iconBadge,
                    {
                      backgroundColor: withAlpha(
                        cat.color,
                        theme.isDark ? 0.22 : 0.14
                      ),
                    },
                  ]}
                >
                  <Ionicons
                    name={cat.icon as IoniconName}
                    size={18}
                    color={cat.color}
                  />
                </View>
                <Text style={[styles.catName, { color: theme.text }]}>
                  {cat.name}
                </Text>
              </Pressable>

              <View style={styles.rowActions}>
                <Pressable onPress={() => openEdit(cat)} hitSlop={8}>
                  <Ionicons
                    name="create-outline"
                    size={19}
                    color={theme.textSecondary}
                  />
                </Pressable>
                <Pressable onPress={() => handleDelete(cat)} hitSlop={8}>
                  <Ionicons
                    name="trash-outline"
                    size={19}
                    color={theme.danger}
                  />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      <Modal
        visible={modalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.backdrop}>
          <Pressable
            style={styles.backdropTouch}
            onPress={() => setModalOpen(false)}
          />
          <View
            style={[
              styles.sheet,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {editing ? 'Editar categoría' : 'Nueva categoría'}
              </Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
                <Ionicons
                  name="close"
                  size={24}
                  color={theme.textSecondary}
                />
              </Pressable>
            </View>

            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Nombre de la categoría"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.nameInput,
                {
                  backgroundColor: theme.surfaceMuted,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
            />

            <Text style={[styles.pickerLabel, { color: theme.textSecondary }]}>
              Color
            </Text>
            <View style={styles.colorGrid}>
              {COLOR_OPTIONS.map((c) => {
                const selected = c === color;
                return (
                  <Pressable
                    key={c}
                    onPress={() => setColor(c)}
                    style={[
                      styles.colorDot,
                      {
                        backgroundColor: c,
                        borderWidth: selected ? 3 : 0,
                        borderColor: theme.text,
                      },
                    ]}
                  />
                );
              })}
            </View>

            <Text style={[styles.pickerLabel, { color: theme.textSecondary }]}>
              Ícono
            </Text>
            <View style={styles.iconGrid}>
              {ICON_OPTIONS.map((ic) => {
                const selected = ic === icon;
                return (
                  <Pressable
                    key={ic}
                    onPress={() => setIcon(ic)}
                    style={[
                      styles.iconCell,
                      {
                        backgroundColor: selected
                          ? withAlpha(color, 0.2)
                          : theme.surfaceMuted,
                        borderColor: selected ? color : 'transparent',
                      },
                    ]}
                  >
                    <Ionicons name={ic} size={20} color={color} />
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={handleSave}
              style={[styles.saveBtn, { backgroundColor: theme.accent }]}
            >
              <Text style={[styles.saveBtnText, { color: theme.onAccent }]}>
                Guardar
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 36,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    paddingVertical: 13,
  },
  newBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  listCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: {
    fontSize: 15,
    fontWeight: '600',
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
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
    padding: 18,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  nameInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  pickerLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  iconCell: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
