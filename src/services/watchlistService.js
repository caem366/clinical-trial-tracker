import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc
} from 'firebase/firestore';
import { firestoreDb, isFirebaseConfigured } from './firebase';

const watchlistCollection = 'trialWatchlists';

export function canUseFirebaseWatchlist() {
  return isFirebaseConfigured && Boolean(firestoreDb);
}

export async function getSavedWatchlist(userId) {
  assertReady(userId);

  const snapshot = await getDocs(
    query(collection(firestoreDb, watchlistCollection, userId, 'savedTrials'), orderBy('savedAt', 'desc'))
  );

  return snapshot.docs.reduce((records, document) => {
    records[document.id] = document.data();
    return records;
  }, {});
}

export async function saveWatchlistTrial(userId, trialRecord) {
  assertReady(userId);

  await setDoc(
    doc(firestoreDb, watchlistCollection, userId, 'savedTrials', trialRecord.nctId),
    {
      ...trialRecord,
      savedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export async function updateWatchlistTrial(userId, nctId, updates) {
  assertReady(userId);

  await updateDoc(doc(firestoreDb, watchlistCollection, userId, 'savedTrials', nctId), {
    ...updates,
    updatedAt: serverTimestamp()
  });
}

export async function deleteWatchlistTrial(userId, nctId) {
  assertReady(userId);

  await deleteDoc(doc(firestoreDb, watchlistCollection, userId, 'savedTrials', nctId));
}

function assertReady(userId) {
  if (!userId) {
    throw new Error('A signed-in user is required for watchlist storage.');
  }

  if (!canUseFirebaseWatchlist()) {
    throw new Error('Firebase is not configured for watchlist storage.');
  }
}
