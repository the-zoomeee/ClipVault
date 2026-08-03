import AsyncStorage from "@react-native-async-storage/async-storage";

const HISTORY_KEY = "ClipVault:history";

export async function getHistory() {
  const raw = await AsyncStorage.getItem(HISTORY_KEY);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function addHistoryItem(item) {
  const list = await getHistory();
  const newItem = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    savedAt: Date.now(),
    ...item,
  };
  const updated = [newItem, ...list];
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  return newItem;
}

export async function removeHistoryItem(id) {
  const list = await getHistory();
  const updated = list.filter((i) => i.id !== id);
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  return updated;
}

export async function clearHistory() {
  await AsyncStorage.removeItem(HISTORY_KEY);
}

export function filterHistory(list, query) {
  if (!query || !query.trim()) return list;
  const q = query.trim().toLowerCase();
  return list.filter(
    (item) =>
      item.title?.toLowerCase().includes(q) ||
      item.quality?.toLowerCase().includes(q) ||
      item.sourceUrl?.toLowerCase().includes(q)
  );
}
