import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import NetInfo from "@react-native-community/netinfo";
import {
  getQueue,
  enqueue,
  updateQueueItem,
  removeFromQueue,
  resetForRetry,
  MAX_ATTEMPTS,
} from "../utils/queue";
import { downloadAndSave } from "../utils/downloader";

const QueueContext = createContext(null);

export function QueueProvider({ children }) {
  const [queue, setQueue] = useState([]);
  const [isOnline, setIsOnline] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const processingRef = useRef(false); // guards against overlapping runs

  const refresh = useCallback(async () => {
    const list = await getQueue();
    setQueue(list);
    return list;
  }, []);

  // Load once on mount.
  useEffect(() => {
    refresh();
  }, [refresh]);

  // Track connectivity; kick off processing whenever we come back online.
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = !!(state.isConnected && state.isInternetReachable !== false);
      setIsOnline((prevOnline) => {
        if (!prevOnline && online) {
          // just came back online
          processQueue();
        }
        return online;
      });
    });
    return () => unsubscribe();
  }, []);

  const processQueue = useCallback(async () => {
    if (processingRef.current) return; 
    processingRef.current = true;
    setIsProcessing(true);

    try {
      while (true) {
        const netState = await NetInfo.fetch();
        const online = !!(netState.isConnected && netState.isInternetReachable !== false);
        if (!online) break;

        const list = await getQueue();
        const next = list.find((i) => i.status === "pending");
        if (!next) break;

        await updateQueueItem(next.id, { status: "downloading" });
        await refresh();

        try {
          await downloadAndSave({
            pageUrl: next.pageUrl,
            formatId: next.formatId,
            qualityLabel: next.qualityLabel,
            title: next.title,
            thumbnail: next.thumbnail,
          });
          await removeFromQueue(next.id);
        } catch (err) {
          const attempts = (next.attempts || 0) + 1;
          const failed = attempts >= MAX_ATTEMPTS;
          await updateQueueItem(next.id, {
            status: failed ? "failed" : "pending",
            attempts,
            lastError: err.message || "Download failed",
          });
          await refresh();
          break;
        }
        await refresh();
      }
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
      refresh();
    }
  }, [refresh]);

  const addToQueue = useCallback(
    async (item) => {
      await enqueue(item);
      await refresh();
      processQueue();
    },
    [refresh, processQueue]
  );

  const retryItem = useCallback(
    async (id) => {
      await resetForRetry(id);
      await refresh();
      processQueue();
    },
    [refresh, processQueue]
  );

  const removeItem = useCallback(
    async (id) => {
      await removeFromQueue(id);
      await refresh();
    },
    [refresh]
  );

  const pendingCount = queue.filter((i) => i.status !== "failed").length;

  return (
    <QueueContext.Provider
      value={{
        queue,
        isOnline,
        isProcessing,
        pendingCount,
        refresh,
        addToQueue,
        retryItem,
        removeItem,
        processQueue,
      }}
    >
      {children}
    </QueueContext.Provider>
  );
}

export function useQueue() {
  return useContext(QueueContext);
}
