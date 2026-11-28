import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Eye, EyeOff, Heart, Volume2, VolumeX } from 'lucide-react';
import { AmbientParticles } from './components/AmbientParticles';
import { BlessingLanterns, type FloatingBlessing } from './components/BlessingLanterns';
import { BotanicalCorners } from './components/BotanicalCorners';
import { HeartButton } from './components/HeartButton';
import { PapercraftCharacter } from './components/PapercraftCharacter';
import { ReunionConfetti } from './components/ReunionConfetti';
import { type GuestRecord, type SharedBlessing } from './components/ShowerOfBlessings';
import { WeddingAnnouncement } from './components/WeddingAnnouncement';
import {
  ADMIN_EMAIL,
  auth,
  BLESSING_COLOR_COUNT,
  BLESSING_MAX_SENDER_LENGTH,
  BLESSING_MAX_TEXT_LENGTH,
  db,
  GUEST_MAX_EMAIL_LENGTH,
  GUEST_MAX_NAME_LENGTH,
  GUEST_MAX_PHONE_LENGTH,
  GUEST_PHONE_PATTERN,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import { playBlessingChime, playReunionChord, playStepChime } from './utils/sound';

const MAX_FLOATING_LANTERNS = 14;

const HUGGING_COUPLE_SRC = `${import.meta.env.BASE_URL}assets/aistudio/cut-out-the-papercraft-couple-cutout-fro__kOB9RqzWd6gYTAGy3-QNA_PqWMST7YSL-rgJ29V5wLKQ_cover_ae5e7b09.png`;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export default function App() {
  const [hasStarted, setHasStarted] = useState(false);
  const [isReuniting, setIsReuniting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stridePhase, setStridePhase] = useState(0);
  const [runIntensity, setRunIntensity] = useState(0);
  const [reunionBlend, setReunionBlend] = useState(0); // 0 -> 1 continuous rAF lerp
  const [announcementBlend, setAnnouncementBlend] = useState(0); // 0 -> 1 continuous rAF lerp
  const [isHolding, setIsHolding] = useState(false);
  const [isDriftingBack, setIsDriftingBack] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lanternsVisible, setLanternsVisible] = useState(true);
  const [huggingImgError, setHuggingImgError] = useState(false);
  const [runSessionId, setRunSessionId] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [sharedWishes, setSharedWishes] = useState<SharedBlessing[]>([]);
  const [guests, setGuests] = useState<GuestRecord[]>([]);
  const [currentGuestProfile, setCurrentGuestProfile] = useState<GuestRecord | null>(null);
  const [firestoreAsyncError, setFirestoreAsyncError] = useState<Error | null>(null);
  const [floatingBlessings, setFloatingBlessings] = useState<FloatingBlessing[]>([]);
  const blessingIdRef = useRef(0);
  const docNumericIdMapRef = useRef<Map<string, number>>(new Map());
  const seenDocIdsRef = useRef<Set<string>>(new Set());
  const reunionHydratedRef = useRef(false);

  if (firestoreAsyncError) {
    throw firestoreAsyncError;
  }

  // Measure stage & character widths for GPU-composited translate3d movement
  const stageRef = useRef<HTMLDivElement>(null);
  const groomBoxRef = useRef<HTMLDivElement>(null);
  const brideBoxRef = useRef<HTMLDivElement>(null);
  const [layoutMetrics, setLayoutMetrics] = useState({
    stageWidth: 896,
    groomWidth: 185,
    brideWidth: 200,
  });

  useEffect(() => {
    const measure = () => {
      const stageWidth = stageRef.current?.clientWidth ?? 896;
      const groomWidth = groomBoxRef.current?.offsetWidth ?? 185;
      const brideWidth = brideBoxRef.current?.offsetWidth ?? 200;
      setLayoutMetrics((prev) => {
        if (
          prev.stageWidth === stageWidth &&
          prev.groomWidth === groomWidth &&
          prev.brideWidth === brideWidth
        ) {
          return prev;
        }
        return { stageWidth, groomWidth, brideWidth };
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    if (stageRef.current) observer.observe(stageRef.current);
    if (groomBoxRef.current) observer.observe(groomBoxRef.current);
    if (brideBoxRef.current) observer.observe(brideBoxRef.current);
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  // Pre-decode the hugging illustration on mount so zero frame drops occur on cross-fade
  useEffect(() => {
    const img = new Image();
    img.src = HUGGING_COUPLE_SRC;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
  }, []);

  // Single mutable physics & lerp state ref driven by 60fps requestAnimationFrame
  const physicsRef = useRef({
    progress: 0,
    velocity: 0,
    boostEnergy: 0,
    holdBlend: 0,
    stridePhase: 0,
    runIntensity: 0,
    reunionBlend: 0,
    announcementBlend: 0,
    isHolding: false,
    hasStarted: false,
    reunitedTriggered: false,
    lastInteractAt: 0,
  });

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Listen for Google Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Listen to signed-in guest's own /guests/{uid} profile (requires verified email)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setCurrentGuestProfile(null);
      return;
    }

    const guestPath = `guests/${user.uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'guests', user.uid),
      (docSnap) => {
        if (!docSnap.exists()) {
          setCurrentGuestProfile(null);
          return;
        }
        const data = docSnap.data() as {
          uid?: string;
          name?: string;
          email?: string;
          phone?: string;
          createdAt?: { toMillis?: () => number } | null;
        };
        setCurrentGuestProfile({
          id: docSnap.id,
          uid: data.uid ?? user.uid,
          name: data.name ?? '',
          email: data.email ?? '',
          phone: data.phone,
          createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
        });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, guestPath);
        } catch (wrapped) {
          setFirestoreAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    return () => unsubscribe();
  }, [authReady, user]);

  // Admin-only real-time listener for all documented guests (Email, Name, Optional Phone)
  useEffect(() => {
    const isAdmin = Boolean(user?.emailVerified && user.email === ADMIN_EMAIL);
    if (!authReady || !isAdmin) {
      setGuests([]);
      return;
    }

    const guestsQuery = query(
      collection(db, 'guests'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      guestsQuery,
      (snapshot) => {
        setGuests(
          snapshot.docs.map((docSnap) => {
            const data = docSnap.data() as {
              uid?: string;
              name?: string;
              email?: string;
              phone?: string;
              createdAt?: { toMillis?: () => number } | null;
            };
            return {
              id: docSnap.id,
              uid: data.uid ?? docSnap.id,
              name: data.name ?? '',
              email: data.email ?? '',
              phone: data.phone,
              createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
            };
          })
        );
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'guests');
        } catch (wrapped) {
          setFirestoreAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    return () => unsubscribe();
  }, [authReady, user]);

  // Real-time Firestore listener for shared wedding blessings
  useEffect(() => {
    const path = 'blessings';
    const blessingsQuery = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(25)
    );

    const unsubscribe = onSnapshot(
      blessingsQuery,
      (snapshot) => {
        const docs: SharedBlessing[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as {
            text?: string;
            sender?: string;
            colorIndex?: number;
            createdAt?: { toMillis?: () => number } | null;
          };
          return {
            id: docSnap.id,
            text: data.text ?? '',
            sender: data.sender,
            colorIndex:
              typeof data.colorIndex === 'number'
                ? data.colorIndex % BLESSING_COLOR_COUNT
                : 0,
            createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
          };
        });

        setSharedWishes(docs);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          setFirestoreAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    return () => unsubscribe();
  }, []);

  const getStableNumericId = useCallback((docId: string): number => {
    const existing = docNumericIdMapRef.current.get(docId);
    if (existing !== undefined) return existing;
    const next = ++blessingIdRef.current;
    docNumericIdMapRef.current.set(docId, next);
    return next;
  }, []);

  const showAnnouncementSlotForLanterns = reunionBlend >= 0.5;

  // Sync Firestore wishes into floating multi-colored lanterns once reunited
  useEffect(() => {
    if (!showAnnouncementSlotForLanterns) {
      reunionHydratedRef.current = false;
      return;
    }

    const activeWishMap = new Map(sharedWishes.map((w) => [w.id, w]));

    if (!reunionHydratedRef.current) {
      reunionHydratedRef.current = true;
      sharedWishes.forEach((w) => seenDocIdsRef.current.add(w.id));
      const initialWishes = sharedWishes.slice(0, MAX_FLOATING_LANTERNS);

      setFloatingBlessings(
        initialWishes.map((w, idx) => ({
          id: getStableNumericId(w.id),
          pulseKey: 1,
          text: w.text,
          sender: w.sender,
          colorIndex: w.colorIndex,
          enterDelayMs: idx * 120,
        }))
      );
      return;
    }

    // Reconcile additions & deletions in real time
    const newlyArrived = sharedWishes.filter((w) => !seenDocIdsRef.current.has(w.id));
    if (newlyArrived.length > 0) {
      newlyArrived.forEach((w) => seenDocIdsRef.current.add(w.id));
      playBlessingChime(soundEnabledRef.current);
    }

    const activeNumericIds = new Set(
      sharedWishes.map((w) => docNumericIdMapRef.current.get(w.id)).filter((n): n is number => n !== undefined)
    );

    setFloatingBlessings((prev) => {
      // Drop lanterns whose Firestore document was deleted
      let next = prev.filter((b) => activeNumericIds.has(b.id));

      // Sync text/color if resolved
      next = next.map((b) => {
        const match = sharedWishes.find((w) => docNumericIdMapRef.current.get(w.id) === b.id);
        return match
          ? { ...b, text: match.text, sender: match.sender, colorIndex: match.colorIndex }
          : b;
      });

      // Append brand-new wishes arriving live
      for (const w of newlyArrived) {
        const numId = getStableNumericId(w.id);
        if (!next.some((b) => b.id === numId)) {
          next = [
            ...next,
            {
              id: numId,
              pulseKey: 1,
              text: w.text,
              sender: w.sender,
              colorIndex: w.colorIndex,
              enterDelayMs: 0,
            },
          ];
        }
      }

      // If somehow fewer than cap & deletions left room, backfill from top wishes
      if (next.length === 0 && activeWishMap.size > 0) {
        return sharedWishes.slice(0, MAX_FLOATING_LANTERNS).map((w, idx) => ({
          id: getStableNumericId(w.id),
          pulseKey: 1,
          text: w.text,
          sender: w.sender,
          colorIndex: w.colorIndex,
          enterDelayMs: idx * 90,
        }));
      }

      return next.slice(-MAX_FLOATING_LANTERNS);
    });
  }, [sharedWishes, showAnnouncementSlotForLanterns, getStableNumericId]);

  const upsertGuestRecord = useCallback(
    async (
      signedInUser: User,
      nameInput?: string,
      phoneInput?: string,
      explicitPhoneUpdate = false
    ) => {
      const email = (signedInUser.email ?? '').trim().slice(0, GUEST_MAX_EMAIL_LENGTH);
      if (!email || !signedInUser.emailVerified) return;

      const guestPath = `guests/${signedInUser.uid}`;
      const guestRef = doc(db, 'guests', signedInUser.uid);

      let existingData: { name?: string; phone?: string } | null = null;
      try {
        const snap = await getDoc(guestRef);
        if (snap.exists()) {
          existingData = snap.data() as { name?: string; phone?: string };
        }
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.GET, guestPath);
        } catch (wrapped) {
          const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
          setFirestoreAsyncError(errObj);
          throw errObj;
        }
      }

      const fallbackName = (
        signedInUser.displayName?.trim() ||
        email.split('@')[0] ||
        'Guest'
      ).slice(0, GUEST_MAX_NAME_LENGTH);
      const resolvedName = (
        nameInput?.trim() ||
        existingData?.name ||
        fallbackName
      ).slice(0, GUEST_MAX_NAME_LENGTH);

      const trimmedPhone = (phoneInput ?? '').trim().slice(0, GUEST_MAX_PHONE_LENGTH);
      const validPhone =
        trimmedPhone && GUEST_PHONE_PATTERN.test(trimmedPhone) ? trimmedPhone : '';

      if (!existingData) {
        const createPayload: Record<string, unknown> = {
          uid: signedInUser.uid,
          name: resolvedName,
          email,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (validPhone) {
          createPayload.phone = validPhone;
        }

        try {
          await setDoc(guestRef, createPayload);
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.CREATE, guestPath);
          } catch (wrapped) {
            const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
            setFirestoreAsyncError(errObj);
            throw errObj;
          }
        }
        return;
      }

      const updatePayload: Record<string, unknown> = {
        name: resolvedName,
        updatedAt: serverTimestamp(),
      };
      if (explicitPhoneUpdate) {
        if (validPhone) {
          updatePayload.phone = validPhone;
        } else if (existingData.phone) {
          updatePayload.phone = deleteField();
        }
      }

      try {
        await updateDoc(guestRef, updatePayload);
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, guestPath);
        } catch (wrapped) {
          const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
          setFirestoreAsyncError(errObj);
          throw errObj;
        }
      }
    },
    []
  );

  const handleSendWish = useCallback(
    async (text: string, sender?: string, phone?: string) => {
      let currentUser = auth.currentUser;
      if (!currentUser) {
        currentUser = await signInWithGoogle();
      }

      if (!currentUser.emailVerified) {
        const unverifiedErr = new Error('Verified email required.') as Error & { code?: string };
        unverifiedErr.code = 'auth/email-unverified';
        throw unverifiedErr;
      }

      const cleanText = text.trim().slice(0, BLESSING_MAX_TEXT_LENGTH);
      if (!cleanText) return;

      await upsertGuestRecord(currentUser, sender, phone, true);

      const cleanSender = (sender ?? '').trim().slice(0, BLESSING_MAX_SENDER_LENGTH);

      const payload: Record<string, unknown> = {
        text: cleanText,
        colorIndex: Math.floor(Math.random() * BLESSING_COLOR_COUNT),
        authorId: currentUser.uid,
        createdAt: serverTimestamp(),
      };
      if (cleanSender.length > 0) {
        payload.sender = cleanSender;
      }

      try {
        await addDoc(collection(db, 'blessings'), payload);
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.CREATE, 'blessings');
        } catch (wrapped) {
          const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
          setFirestoreAsyncError(errObj);
          throw errObj;
        }
      }
    },
    [upsertGuestRecord]
  );

  const handleDeleteWish = useCallback(async (blessingId: string) => {
    const path = `blessings/${blessingId}`;
    try {
      await deleteDoc(doc(db, 'blessings', blessingId));
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch (wrapped) {
        const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
        setFirestoreAsyncError(errObj);
        throw errObj;
      }
    }
  }, []);

  const handleDeleteGuest = useCallback(async (guestId: string) => {
    const path = `guests/${guestId}`;
    try {
      await deleteDoc(doc(db, 'guests', guestId));
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch (wrapped) {
        const errObj = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
        setFirestoreAsyncError(errObj);
        throw errObj;
      }
    }
  }, []);

  const handleSignIn = useCallback(async () => {
    const signedInUser = await signInWithGoogle();
    await upsertGuestRecord(signedInUser);
  }, [upsertGuestRecord]);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
  }, []);

  const beginReunion = useCallback(() => {
    const st = physicsRef.current;
    if (st.reunitedTriggered) return;
    st.reunitedTriggered = true;
    st.isHolding = false;
    setIsHolding(false);
    setIsDriftingBack(false);
    setIsReuniting(true);
    playReunionChord(soundEnabledRef.current);
  }, []);

  // Unified 60fps requestAnimationFrame physics + lerp loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const st = physicsRef.current;

      if (st.reunitedTriggered) {
        const progressAlpha = 1 - Math.exp(-8.5 * dt);
        const settleAlpha = 1 - Math.exp(-5.0 * dt);
        const blendAlpha = 1 - Math.exp(-2.6 * dt);
        const cardAlpha = 1 - Math.exp(-3.4 * dt);

        st.progress = lerp(st.progress, 1, progressAlpha);
        st.runIntensity = lerp(st.runIntensity, 0, settleAlpha);
        st.stridePhase += dt * (4.5 * st.runIntensity);

        st.reunionBlend = lerp(st.reunionBlend, 1, blendAlpha);
        if (st.reunionBlend > 0.999) st.reunionBlend = 1;

        if (st.reunionBlend >= 0.56) {
          st.announcementBlend = lerp(st.announcementBlend, 1, cardAlpha);
          if (st.announcementBlend > 0.999) st.announcementBlend = 1;
        }

        setProgress(st.progress);
        setRunIntensity(st.runIntensity);
        setStridePhase(st.stridePhase);
        setReunionBlend(st.reunionBlend);
        setAnnouncementBlend(st.announcementBlend);

        if (
          st.reunionBlend < 1 ||
          st.announcementBlend < 1 ||
          st.runIntensity > 0.002
        ) {
          rafId = requestAnimationFrame(tick);
        }
        return;
      }

      // Smoothly interpolate hold engagement & tap boost energy (eliminates step transitions)
      const holdAlpha = 1 - Math.exp(-(st.isHolding ? 9.0 : 5.5) * dt);
      st.holdBlend = lerp(st.holdBlend, st.isHolding ? 1 : 0, holdAlpha);
      st.boostEnergy *= Math.exp(-3.3 * dt);
      if (st.boostEnergy < 0.001) st.boostEnergy = 0;

      // Forward attraction smoothly fights growing central resistance
      const holdSpeed = st.holdBlend * (0.31 - st.progress * 0.06);
      const tapSpeed = st.boostEnergy * (0.42 - st.progress * 0.09);
      const forwardDrive = holdSpeed + tapSpeed;

      // Continuous elastic de-attraction glides in smoothly as attraction fades
      const engagement = clamp01(st.holdBlend * 1.45 + st.boostEnergy * 1.55);
      const pullWeight = st.progress > 0 ? 1 - engagement : 0;
      const deattractDrive = -(0.12 + st.progress * 0.25) * pullWeight;

      const targetVelocity = forwardDrive + deattractDrive;
      const velocityAlpha = 1 - Math.exp(-7.2 * dt);
      st.velocity = lerp(st.velocity, targetVelocity, velocityAlpha);

      st.progress = clamp01(st.progress + st.velocity * dt);

      if (st.progress <= 0.0005 && engagement < 0.05) {
        st.progress = 0;
        if (st.velocity < 0) st.velocity = 0;
      }

      const speedMag = Math.abs(st.velocity);
      const movingForward = st.velocity > 0.012 || st.holdBlend > 0.15;
      const movingBack = st.velocity < -0.018 && st.progress > 0.002;
      setIsDriftingBack(movingBack);

      const targetIntensity = movingForward
        ? Math.min(1, 0.55 + speedMag * 1.7)
        : movingBack
          ? Math.min(0.72, 0.15 + speedMag * 2.2)
          : 0;

      st.runIntensity = lerp(st.runIntensity, targetIntensity, 1 - Math.exp(-10 * dt));

      if (st.runIntensity > 0.03) {
        const cadence = 10.5 + speedMag * 16;
        st.stridePhase += dt * cadence;
      } else {
        st.stridePhase += dt * 3.0;
      }

      setProgress(st.progress);
      setStridePhase(st.stridePhase);
      setRunIntensity(st.runIntensity);

      if (st.progress >= 0.992) {
        beginReunion();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [runSessionId, beginReunion]);

  const applyTapImpulse = useCallback(() => {
    const st = physicsRef.current;
    if (st.reunitedTriggered) return;

    if (!st.hasStarted) {
      st.hasStarted = true;
      setHasStarted(true);
    }

    st.lastInteractAt = performance.now();
    // Smooth energy boost instead of instant velocity snap
    st.boostEnergy = Math.min(1, st.boostEnergy + 0.52);

    playStepChime(st.progress, soundEnabledRef.current);

    if (st.progress >= 0.992) {
      beginReunion();
    }
  }, [beginReunion]);

  const handlePressStart = useCallback(() => {
    const st = physicsRef.current;
    if (st.reunitedTriggered) return;

    st.isHolding = true;
    setIsHolding(true);
    applyTapImpulse();
  }, [applyTapImpulse]);

  const handlePressEnd = useCallback(() => {
    physicsRef.current.isHolding = false;
    setIsHolding(false);
  }, []);

  useEffect(() => {
    const release = () => {
      if (physicsRef.current.isHolding) {
        physicsRef.current.isHolding = false;
        setIsHolding(false);
      }
    };
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !physicsRef.current.reunitedTriggered) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'BUTTON' || activeTag === 'A' || activeTag === 'INPUT') return;
        e.preventDefault();
        if (!e.repeat) {
          handlePressStart();
        } else {
          applyTapImpulse();
        }
      }
    };
    const onGlobalKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'BUTTON' || activeTag === 'A' || activeTag === 'INPUT') return;
        handlePressEnd();
      }
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('keydown', onGlobalKeyDown);
    window.addEventListener('keyup', onGlobalKeyUp);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('keydown', onGlobalKeyDown);
      window.removeEventListener('keyup', onGlobalKeyUp);
    };
  }, [applyTapImpulse, handlePressEnd, handlePressStart]);

  const handleReplay = useCallback(() => {
    const st = physicsRef.current;
    st.progress = 0;
    st.velocity = 0;
    st.boostEnergy = 0;
    st.holdBlend = 0;
    st.stridePhase = 0;
    st.runIntensity = 0;
    st.reunionBlend = 0;
    st.announcementBlend = 0;
    st.isHolding = false;
    st.hasStarted = false;
    st.reunitedTriggered = false;
    st.lastInteractAt = 0;

    setHasStarted(false);
    setIsReuniting(false);
    setProgress(0);
    setStridePhase(0);
    setRunIntensity(0);
    setReunionBlend(0);
    setAnnouncementBlend(0);
    setIsHolding(false);
    setIsDriftingBack(false);
    reunionHydratedRef.current = false;
    seenDocIdsRef.current.clear();
    setFloatingBlessings([]);
    setRunSessionId((id) => id + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // ================= CONTINUOUS LERP CURVES (ZERO CLASS SWITCHES) =================
  // Running couple fades out & settles smoothly during reunionBlend [0.12 .. 0.62]
  const coupleFadeOut = smoothstep(0.12, 0.62, reunionBlend);
  const coupleOpacity = 1 - coupleFadeOut;
  const coupleScale = lerp(1, 0.96, coupleFadeOut);

  // Center heart blooms smoothly during [0.0 .. 0.35], then dissolves [0.45 .. 0.80]
  const heartIn = smoothstep(0.0, 0.32, reunionBlend);
  const heartOut = smoothstep(0.45, 0.82, reunionBlend);
  const centerHeartOpacity = heartIn * (1 - heartOut);
  const centerHeartScale = lerp(0.75, 1.18, heartIn);

  // Warm center aura brightens smoothly from travel progress -> reunion
  const auraOpacity = clamp01(Math.max(0.2, progress * 0.65) + reunionBlend * 0.35);

  // Exact original hugging illustration cross-fades & settles smoothly [0.24 .. 0.85]
  const huggingBlend = smoothstep(0.24, 0.85, reunionBlend);
  const huggingOpacity = huggingBlend;
  const huggingScale = lerp(0.9, 1, huggingBlend);
  const huggingOffsetY = lerp(8, 0, huggingBlend);

  // Controls fade out smoothly [0.0 .. 0.42] before announcement slot swaps cleanly at 0.50
  const controlsOpacity = 1 - smoothstep(0.0, 0.42, reunionBlend);
  const controlsOffsetY = lerp(0, -10, 1 - controlsOpacity);
  const showAnnouncementSlot = reunionBlend >= 0.5;

  // Pure GPU-composited horizontal travel distances (edges -> center meeting point)
  const groomMaxTravel = Math.max(
    0,
    layoutMetrics.stageWidth / 2 - layoutMetrics.groomWidth * 0.85
  );
  const brideMaxTravel = Math.max(
    0,
    layoutMetrics.stageWidth / 2 - layoutMetrics.brideWidth * 0.85
  );
  const groomX = progress * groomMaxTravel;
  const brideX = -progress * brideMaxTravel;

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[radial-gradient(ellipse_at_50%_38%,#FFFBF6_0%,#FAF0E6_55%,#F4E2DB_100%)]">
      {/* Brighter reunion background layer smoothly lerped in via opacity (zero class-switch repaint) */}
      <div
        aria-hidden="true"
        style={{ opacity: reunionBlend }}
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_50%_38%,#FFFDF9_0%,#FDECE8_48%,#F7DDD6_100%)]"
      />

      {/* Subtle warm ambient light bloom in center */}
      <div
        aria-hidden="true"
        style={{
          opacity: lerp(0.55, 1, reunionBlend),
          transform: `translate3d(-50%, -50%, 0) scale(${lerp(0.85, 1.15, reunionBlend)})`,
        }}
        className="pointer-events-none fixed left-1/2 top-1/2 h-[420px] w-[420px] sm:h-[620px] sm:w-[620px] rounded-full bg-[#FFE4CE]/75 blur-3xl will-change-[opacity,transform]"
      />

      <BotanicalCorners />
      <AmbientParticles celebrating={reunionBlend > 0.25} />
      <ReunionConfetti
        active={isReuniting}
        burstKey={runSessionId}
        originElementRef={stageRef}
      />
      <BlessingLanterns
        items={floatingBlessings}
        visible={lanternsVisible}
        onTouchLantern={() => playBlessingChime(soundEnabledRef.current)}
      />

      {/* Minimal Top-Right Utility Controls (One-Click Lantern Toggle + Sound Toggle) */}
      <div className="fixed right-4 top-4 z-30 flex items-center gap-2">
        {showAnnouncementSlot && (
          <button
            type="button"
            onClick={() => setLanternsVisible((v) => !v)}
            aria-pressed={!lanternsVisible}
            aria-label={lanternsVisible ? 'Hide floating lanterns' : 'Show floating lanterns'}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[#D8B48A]/50 bg-white/88 px-3.5 text-xs font-medium text-[#7A1C38] shadow-xs backdrop-blur-xs transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
          >
            {lanternsVisible ? (
              <>
                <EyeOff className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                <span>Hide lanterns</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
                <span>Show lanterns</span>
              </>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={() => setSoundEnabled((v) => !v)}
          aria-label={soundEnabled ? 'Mute sound chimes' : 'Enable sound chimes'}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#D8B48A]/50 bg-white/85 text-[#7A1C38] shadow-xs transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
        >
          {soundEnabled ? (
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <VolumeX className="h-4 w-4 text-[#8E6F74]" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Main Centered Invitation Canvas */}
      <main className="relative z-20 mx-auto flex min-h-screen w-full max-w-5xl flex-col items-center justify-start px-3 pt-10 pb-10 sm:px-6 sm:pt-12 md:pt-14">
        {/* Centered Header Title & Subtitle */}
        <header
          data-lantern-avoid="true"
          className="mx-auto flex w-full max-w-2xl flex-col items-center text-center"
        >
          <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl font-semibold tracking-tight text-[#7A1C38] text-balance drop-shadow-[0_2px_10px_rgba(255,255,255,0.8)]">
            Our Journey to Forever
          </h1>

          <div className="mx-auto mt-3 flex items-center justify-center gap-3" aria-hidden="true">
            <span className="h-px w-16 sm:w-28 bg-gradient-to-r from-transparent to-[#A6264B]/60" />
            <Heart className="h-3.5 w-3.5 fill-[#A6264B] text-[#A6264B]" />
            <span className="h-px w-16 sm:w-28 bg-gradient-to-l from-transparent to-[#A6264B]/60" />
          </div>

          <p className="mt-3 font-serif text-lg sm:text-xl md:text-2xl italic font-medium text-[#6B3B45] text-balance">
            Two hearts. Two journeys. One beautiful forever.
          </p>
        </header>

        {/* Interactive Stage + Controls */}
        <section
          aria-label="Interactive couple reunion stage"
          onPointerDown={(e) => {
            if (!isReuniting) {
              if ((e.target as HTMLElement).closest('button')) return;
              handlePressStart();
            }
          }}
          onPointerUp={handlePressEnd}
          onPointerCancel={handlePressEnd}
          style={{ touchAction: !isReuniting ? 'manipulation' : 'auto' }}
          className={`relative mt-5 sm:mt-7 flex w-full flex-col items-center justify-center select-none ${
            !isReuniting ? 'cursor-pointer' : ''
          }`}
        >
          {/* Fixed-height Stage so reunion never causes layout recalculations */}
          <div
            ref={stageRef}
            className="relative mx-auto h-[280px] sm:h-[355px] md:h-[415px] w-full max-w-4xl"
          >
            {/* Subtle dotted romantic pathway on the ground */}
            <div
              aria-hidden="true"
              style={{ opacity: 1 - smoothstep(0.0, 0.45, reunionBlend) }}
              className="pointer-events-none absolute inset-x-10 sm:inset-x-20 bottom-3 flex items-center justify-center"
            >
              <div className="h-px w-full border-b-2 border-dashed border-[#C99870]/45" />
            </div>

            {/* Center Glowing Heart & Warm Aura (100% rAF lerped) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 bottom-6 z-10 -translate-x-1/2"
              style={{ opacity: auraOpacity }}
            >
              <div className="flex h-52 w-52 sm:h-72 sm:w-72 items-center justify-center rounded-full bg-[radial-gradient(circle,rgba(255,214,221,0.9)_0%,rgba(235,215,190,0.45)_48%,transparent_75%)]">
                <Heart
                  style={{
                    opacity: centerHeartOpacity,
                    transform: `scale(${centerHeartScale})`,
                  }}
                  className="h-16 w-16 sm:h-20 sm:w-20 fill-[#C93B5B]/85 text-[#C93B5B] drop-shadow-[0_0_24px_rgba(201,59,91,0.45)] will-change-[opacity,transform]"
                />
              </div>
            </div>

            {/* ================= GROOM (Left -> Center, pure rAF lerp) ================= */}
            <div
              ref={groomBoxRef}
              className="absolute bottom-2 left-0 flex items-end will-change-[opacity,transform]"
              style={{
                opacity: coupleOpacity,
                transform: `translate3d(${groomX}px, 0, 0) scale(${coupleScale})`,
                pointerEvents: coupleOpacity > 0.05 ? 'auto' : 'none',
                zIndex: 12,
              }}
            >
              <PapercraftCharacter
                role="groom"
                stridePhase={stridePhase}
                runIntensity={runIntensity}
                isDriftingBack={isDriftingBack}
                isReuniting={isReuniting}
              />
            </div>

            {/* ================= BRIDE (Right -> Center, pure rAF lerp) ================= */}
            <div
              ref={brideBoxRef}
              className="absolute bottom-2 right-0 flex items-end will-change-[opacity,transform]"
              style={{
                opacity: coupleOpacity,
                transform: `translate3d(${brideX}px, 0, 0) scale(${coupleScale})`,
                pointerEvents: coupleOpacity > 0.05 ? 'auto' : 'none',
                zIndex: 13,
              }}
            >
              <PapercraftCharacter
                role="bride"
                stridePhase={stridePhase + 0.45}
                runIntensity={runIntensity}
                isDriftingBack={isDriftingBack}
                isReuniting={isReuniting}
              />
            </div>

            {/* ================= TOP "Rafid ♥ Dilruba" REVEAL CREST ABOVE HUGGING COUPLE ================= */}
            {(() => {
              const crestBlend = smoothstep(0.32, 0.84, reunionBlend);
              return (
                <div
                  aria-hidden={crestBlend < 0.1}
                  style={{
                    opacity: crestBlend,
                    transform: `translate3d(0, ${lerp(12, 0, crestBlend)}px, 0) scale(${lerp(0.92, 1, crestBlend)})`,
                    filter: crestBlend < 0.99 ? `blur(${lerp(4, 0, crestBlend)}px)` : 'none',
                  }}
                  className="pointer-events-none absolute inset-x-0 top-1 sm:top-2 z-30 mx-auto flex w-full max-w-lg flex-col items-center justify-center px-4 text-center will-change-[opacity,transform]"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-10 -inset-y-2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,246,236,0.95)_0%,rgba(247,209,216,0.45)_55%,transparent_78%)] blur-md"
                  />

                  {/* 1fr - auto - 1fr locks the Heart dead-center regardless of name lengths */}
                  <div
                    data-lantern-avoid="true"
                    className="relative grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-4"
                  >
                    <span className="text-right font-serif text-3xl sm:text-4xl md:text-[2.6rem] font-semibold tracking-wide text-[#7A1C38] drop-shadow-[0_2px_10px_rgba(255,250,244,0.95)]">
                      Rafid
                    </span>

                    <span className="relative inline-flex items-center justify-center px-1">
                      <span
                        aria-hidden="true"
                        className="animate-reunion-halo absolute inset-0 -m-2.5 rounded-full bg-[#F29EB0]/55 blur-md"
                      />
                      <Heart
                        aria-label="loves"
                        className="relative h-5 w-5 sm:h-6 sm:w-6 fill-[#B92D49] text-[#B92D49] drop-shadow-[0_2px_10px_rgba(185,45,73,0.5)]"
                      />
                    </span>

                    <span className="text-left font-serif text-3xl sm:text-4xl md:text-[2.6rem] font-semibold tracking-wide text-[#7A1C38] drop-shadow-[0_2px_10px_rgba(255,250,244,0.95)]">
                      Dilruba
                    </span>
                  </div>

                  {/* Delicate centered champagne underline flourish */}
                  <div
                    aria-hidden="true"
                    className="relative mt-1.5 flex w-44 sm:w-56 items-center justify-center gap-2"
                  >
                    <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#C99870]/85" />
                    <span className="h-1.5 w-1.5 rotate-45 bg-[#C99870]" />
                    <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#C99870]/85" />
                  </div>
                </div>
              );
            })()}

            {/* ================= FINAL ORIGINAL HUGGING ILLUSTRATION (100% rAF lerp) ================= */}
            <div
              className="pointer-events-none absolute inset-x-0 -bottom-2 sm:-bottom-3 md:-bottom-4 z-20 flex items-end justify-center will-change-[opacity,transform]"
              style={{
                opacity: huggingOpacity,
                transform: `translate3d(0, ${huggingOffsetY}px, 0) scale(${huggingScale})`,
                transformOrigin: '50% 82%',
              }}
            >
              <div className="relative flex flex-col items-center">
                {/* Backlit Bloom Effect radiating from behind the hugging couple */}
                <div
                  aria-hidden="true"
                  style={{
                    opacity: huggingOpacity,
                    transform: `scale(${lerp(0.72, 1.08, huggingBlend)})`,
                  }}
                  className="pointer-events-none absolute left-1/2 top-[48%] z-0 h-[270px] w-[270px] sm:h-[360px] sm:w-[360px] md:h-[420px] md:w-[420px] -translate-x-1/2 -translate-y-1/2 will-change-[opacity,transform]"
                >
                  {/* Outer warm blush & champagne bloom */}
                  <div className="animate-reunion-halo absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(255,248,236,0.95)_0%,rgba(255,222,208,0.72)_34%,rgba(244,182,198,0.34)_58%,transparent_76%)] blur-2xl" />
                  {/* Feathered backlit rays */}
                  <div
                    className="absolute inset-4 rounded-full opacity-70 blur-md"
                    style={{
                      background:
                        'repeating-conic-gradient(from 0deg, rgba(255,246,228,0.65) 0deg 12deg, transparent 12deg 30deg)',
                      maskImage:
                        'radial-gradient(circle, rgba(0,0,0,1) 18%, rgba(0,0,0,0.45) 48%, transparent 72%)',
                      WebkitMaskImage:
                        'radial-gradient(circle, rgba(0,0,0,1) 18%, rgba(0,0,0,0.45) 48%, transparent 72%)',
                    }}
                  />
                  {/* Tight luminous core right behind the couple's shoulders & heads */}
                  <div className="absolute left-1/2 top-[44%] h-40 w-40 sm:h-52 sm:w-52 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFFDF7]/95 blur-xl" />
                </div>

                {!huggingImgError ? (
                  <img
                    src={HUGGING_COUPLE_SRC}
                    alt="Rafid and Dilruba warmly hugging together"
                    referrerPolicy="no-referrer"
                    decoding="async"
                    onError={() => setHuggingImgError(true)}
                    className="relative z-10 h-[250px] sm:h-[330px] md:h-[385px] w-auto object-contain drop-shadow-[0_0_26px_rgba(255,234,210,0.9)] drop-shadow-[0_14px_24px_rgba(122,28,56,0.2)]"
                    draggable={false}
                  />
                ) : (
                  <div className="relative z-10 flex h-[220px] w-[185px] flex-col items-center justify-center rounded-3xl border border-[#D8B48A]/60 bg-[#FFFDF9] p-6 text-center shadow-lg">
                    <Heart className="h-12 w-12 fill-[#A6264B] text-[#A6264B]" />
                    <p className="mt-3 font-serif text-2xl font-semibold text-[#7A1C38]">
                      Together Forever
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Lower Centered Area: rAF-lerped controls fade out while opacity=0 before Rafid ♥ Dilruba + announcement lerp in */}
          <div className="relative mt-5 flex w-full flex-col items-center justify-start">
            {!showAnnouncementSlot ? (
              <div
                style={{
                  opacity: controlsOpacity,
                  transform: `translate3d(0, ${controlsOffsetY}px, 0)`,
                  pointerEvents: controlsOpacity > 0.2 ? 'auto' : 'none',
                }}
                className="mx-auto flex w-full flex-col items-center justify-center gap-3 px-2 py-2 text-center will-change-[opacity,transform]"
              >
                <HeartButton
                  progress={progress}
                  isHolding={isHolding}
                  hasStarted={hasStarted}
                  onPressStart={handlePressStart}
                  onPressEnd={handlePressEnd}
                  onKeyTap={applyTapImpulse}
                />
                <p className="max-w-md text-center text-xs text-[#7E5D63]">
                  Tip: Rapidly tap, click anywhere on the stage, or hold the heart button (or press Space)
                </p>
              </div>
            ) : (
              <WeddingAnnouncement
                revealBlend={announcementBlend}
                onReplay={handleReplay}
                wishes={sharedWishes}
                guests={guests}
                currentGuestProfile={currentGuestProfile}
                user={user}
                authReady={authReady}
                onSendWish={handleSendWish}
                onDeleteWish={handleDeleteWish}
                onDeleteGuest={handleDeleteGuest}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
              />
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
