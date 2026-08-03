import AsyncStorage from "@react-native-async-storage/async-storage";

const QUEUE_KEY = "ClipVault:queue";
export const MAX_ATTEMPTS = 5;

export async function getQueue() {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function saveQueue(list) {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(list));
  return list;
}

export async function enqueue(item) {
  const list = await getQueue();
  const newItem = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    status: "pending",
    attempts: 0,
    lastError: null,
    addedAt: Date.now(),
    ...item,
  };
  return saveQueue([newItem, ...list]);
}

export async function updateQueueItem(id, patch) {
  const list = await getQueue();
  const updated = list.map((i) => (i.id === id ? { ...i, ...patch } : i));
  return saveQueue(updated);
}

export async function removeFromQueue(id) {
  const list = await getQueue();
  const updated = list.filter((i) => i.id !== id);
  return saveQueue(updated);
}

export async function resetForRetry(id) {
  return updateQueueItem(id, { status: "pending", lastError: null });
}
