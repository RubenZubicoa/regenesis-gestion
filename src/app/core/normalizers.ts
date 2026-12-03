import type { Client } from '../models/client';
import {
  latestDailyStepsGoal,
  type DailySteps,
  type DailyStepsChartDay,
} from '../models/daily-steps';
import type { Macros } from '../models/macros';
import type { FilesAttachment } from '../models/files-attachment';
import { readMealIngredients, type Meal } from '../models/meal';
import type { MealMaster } from '../models/meal-master';
import type { Measurement } from '../models/measurement';
import type { MeasurementMaster } from '../models/MeasurementMaster';
import { isProgressImagePose, type ProgressImage } from '../models/progress-image';
import {
  DAILY_RECALL_MEALS,
  emptyDailyRecall,
  emptyDailyRecallEntry,
  emptyEatingHabits,
  emptyExerciseHabits,
  emptyLaboralHabits,
  emptyLifestyle,
  emptyPersonalHistory,
  type DailyRecall,
  type TechnicalSpecifications,
} from '../models/technical-specifications';
import type { Program } from '../models/program';
import type { Review, ReviewStatus } from '../models/review';
import type { RoutineDay } from '../models/routine-day';
import type { RoutineMaster } from '../models/routine-master';
import type { Supplements } from '../models/supplements';
import type { Weight } from '../models/weight';
import type { Wellness } from '../models/wellness';
import type { WorkoutHistory } from '../models/workout-history';

type ApiRecord = Record<string, unknown>;

function asApiRecord(raw: unknown): ApiRecord {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as ApiRecord) : {};
}

function str(raw: ApiRecord, key: string, fallback = ''): string {
  return String(raw[key] ?? fallback);
}

function num(raw: ApiRecord, key: string, fallback = 0): number {
  return Number(raw[key] ?? fallback);
}

function bool(raw: ApiRecord, key: string, fallback = true): boolean {
  const value = raw[key];
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  if (value === undefined || value === null || value === '') return fallback;
  return Boolean(value);
}

export function normalizeId(id: unknown): string {
  if (typeof id === 'string') return id;
  if (id && typeof id === 'object' && '$oid' in id) {
    return String((id as { $oid: string }).$oid);
  }
  return String(id ?? '');
}

function normalizeDate(value: unknown): string {
  if (typeof value === 'string') return value.slice(0, 10);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (value && typeof value === 'object' && '$date' in value) {
    return String((value as { $date: string }).$date).slice(0, 10);
  }
  return String(value ?? '');
}

export function normalizeClient(raw: unknown): Client {
  const r = asApiRecord(raw);
  return {
    _id: normalizeId(r['_id']),
    name: str(r, 'name'),
    fullName: str(r, 'fullName'),
    email: str(r, 'email'),
    telefono: str(r, 'telefono'),
    goal: str(r, 'goal'),
    coach: str(r, 'coach'),
    plan: str(r, 'plan'),
    program: normalizeId(r['program']),
    startDate: normalizeDate(r['startDate']),
    endDate: normalizeDate(r['endDate']),
    week: num(r, 'week', 1),
    totalWeeks: num(r, 'totalWeeks', 12),
    isActive: bool(r, 'isActive', true),
    avatar: str(r, 'avatar'),
  };
}

export function normalizeProgram(raw: unknown): Program {
  const r = asApiRecord(raw);
  return {
    _id: normalizeId(r['_id']),
    name: str(r, 'name'),
    description: str(r, 'description'),
  };
}

export function normalizeReview(raw: unknown): Review {
  const r = asApiRecord(raw);
  return {
    _id: normalizeId(r['_id']),
    clientId: normalizeId(r['clientId']),
    title: str(r, 'title'),
    date: str(r, 'date'),
    status: str(r, 'status', 'upcoming') as ReviewStatus,
    note: str(r, 'note'),
  };
}

export function normalizeWeight(raw: unknown): Weight {
  const r = asApiRecord(raw);
  const labelsRaw = Array.isArray(r['labels']) ? r['labels'] : [];
  const dataRaw = Array.isArray(r['data']) ? r['data'] : [];
  return {
    _id: normalizeId(r['_id']),
    clientId: normalizeId(r['clientId']),
    labels: labelsRaw.map(String),
    data: dataRaw.map(Number),
    start: num(r, 'start'),
    current: num(r, 'current'),
    target: num(r, 'target'),
    unit: str(r, 'unit', 'kg'),
  };
}

export function normalizeMacros(raw: unknown): Macros {
  const r = asApiRecord(raw);
  const itemsRaw = Array.isArray(r['items']) ? r['items'] : [];
  return {
    _id: normalizeId(r['_id']),
    clientId: normalizeId(r['clientId']),
    calories: num(r, 'calories'),
    target: num(r, 'target'),
    items: itemsRaw.map((entry) => {
      const item = asApiRecord(entry);
      return {
        key: str(item, 'key'),
        label: str(item, 'label'),
        shortLabel: str(item, 'shortLabel'),
        grams: num(item, 'grams'),
        target: num(item, 'target'),
        tone: str(item, 'tone', 'gold'),
      };
    }),
  };
}

export function normalizeMeal(raw: unknown): Meal {
  const r = asApiRecord(unwrapMealEntity(raw));
  const slotsRaw = Array.isArray(r['slots']) ? r['slots'] : [];
  return {
    _id: normalizeId(r['_id']),
    clientId: normalizeId(r['clientId']),
    slots: slotsRaw.map((entry) => {
      const slot = asApiRecord(entry);
      const optionsRaw = Array.isArray(slot['options']) ? slot['options'] : [];
      return {
        label: str(slot, 'label'),
        time: str(slot, 'time'),
        icon: str(slot, 'icon'),
        options: optionsRaw.map((opt) => {
          const option = asApiRecord(opt);
          const ingredients = readMealIngredients(
            option['ingredients'] ?? option['ingredientes'],
          );
          return {
            name: str(option, 'name'),
            kcal: num(option, 'kcal'),
            observations:
              str(option, 'observations') || str(option, 'description') || undefined,
            ingredients,
          };
        }),
      };
    }),
  };
}

function unwrapMealEntity(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  const rec = raw as ApiRecord;
  const nested = rec['data'] ?? rec['item'] ?? rec['meal'] ?? rec['plan'];
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    const inner = nested as ApiRecord;
    if (Array.isArray(inner['slots'])) return nested;
  }
  return raw;
}

export function normalizeFilesAttachment(raw: unknown): FilesAttachment {
  const r = asApiRecord(raw);
  return {
    _id: normalizeId(r['_id']),
    clientId: normalizeId(r['clientId']),
    meal: str(r, 'meal'),
    workout: str(r, 'workout') || str(r, 'worlout'),
    shoppingList: str(r, 'shoppingList'),
    createdAt: str(r, 'createdAt'),
    updatedAt: str(r, 'updatedAt'),
  };
}

export function normalizeMealMaster(raw: unknown): MealMaster {
  const meal = normalizeMeal(raw);
  const r = asApiRecord(raw);
  return {
    _id: meal._id,
    nombre: str(r, 'nombre') || str(r, 'name') || str(r, 'title'),
    descripcion: str(r, 'descripcion') || str(r, 'description'),
    slots: meal.slots,
  };
}

export function normalizeSupplements(raw: unknown): Supplements {
  const r = asApiRecord(raw);
  const elementsRaw = Array.isArray(r['elements']) ? r['elements'] : [];
  return {
    _id: normalizeId(r['_id']),
    clientId: normalizeId(r['clientId']),
    elements: elementsRaw.map((entry) => {
      const el = asApiRecord(entry);
      return {
        name: str(el, 'name'),
        dose: str(el, 'dose'),
        when: str(el, 'when'),
        icon: str(el, 'icon'),
        ...(str(el, 'purchaseLink')
          ? { purchaseLink: str(el, 'purchaseLink') }
          : {}),
      };
    }),
  };
}

export function normalizeRoutineDay(raw: unknown): RoutineDay {
  const r = asApiRecord(raw);
  const exercisesRaw = Array.isArray(r['exercises']) ? r['exercises'] : [];
  return {
    _id: normalizeId(r['_id']),
    clientId: normalizeId(r['clientId']),
    day: str(r, 'day'),
    focus: str(r, 'focus'),
    done: Boolean(r['done']),
    duration: str(r, 'duration'),
    exercises: exercisesRaw.map((entry) => {
      const ex = asApiRecord(entry);
      const typeRaw = str(ex, 'type', 'strength');
      const repRangeRaw =
        ex['repRange'] && typeof ex['repRange'] === 'object'
          ? asApiRecord(ex['repRange'])
          : null;
      const image = str(ex, 'imageUrl') || str(ex, 'image');
      return {
        exerciseId: normalizeId(ex['exerciseId']),
        name: str(ex, 'name', 'Ejercicio'),
        type: typeRaw === 'cardio' ? 'cardio' : 'strength',
        ...(image ? { image } : {}),
        sets: str(ex, 'sets'),
        rest: str(ex, 'rest'),
        seriesCount: ex['seriesCount'] != null ? num(ex, 'seriesCount') : undefined,
        ...(repRangeRaw
          ? {
              repRange: {
                min: num(repRangeRaw, 'min'),
                max: num(repRangeRaw, 'max'),
              },
            }
          : {}),
        ...(ex['repUnit'] === 'reps' || ex['repUnit'] === 's'
          ? { repUnit: ex['repUnit'] as 'reps' | 's' }
          : {}),
        ...(ex['targetKm'] != null ? { targetKm: num(ex, 'targetKm') } : {}),
      };
    }),
  };
}

export function normalizeRoutineMaster(raw: unknown): RoutineMaster {
  const day = normalizeRoutineDay(raw);
  return {
    _id: day._id,
    day: day.day,
    focus: day.focus,
    done: false,
    duration: day.duration,
    exercises: day.exercises,
  };
}

export function normalizeWorkoutHistory(raw: unknown): WorkoutHistory {
  const r = asApiRecord(raw);
  const exercisesRaw = Array.isArray(r['exercises']) ? r['exercises'] : [];
  return {
    _id: normalizeId(r['_id']),
    clientId: normalizeId(r['clientId']),
    week: num(r, 'week'),
    date: normalizeDate(r['date']),
    day: str(r, 'day'),
    focus: str(r, 'focus'),
    duration: str(r, 'duration'),
    durationMinutes: num(r, 'durationMinutes'),
    exercises: exercisesRaw.map((entry) => {
      const ex = asApiRecord(entry);
      const strengthSetsRaw = Array.isArray(ex['strengthSets']) ? ex['strengthSets'] : undefined;
      const cardioRaw =
        ex['cardio'] && typeof ex['cardio'] === 'object'
          ? asApiRecord(ex['cardio'])
          : undefined;
      return {
        name: str(ex, 'name'),
        type: str(ex, 'type', 'strength') as 'strength' | 'cardio',
        strengthSets: strengthSetsRaw?.map((set) => {
          const s = asApiRecord(set);
          return {
            set: num(s, 'set'),
            weightKg: num(s, 'weightKg'),
            reps: num(s, 'reps'),
          };
        }),
        cardio: cardioRaw
          ? {
              km: num(cardioRaw, 'km'),
              speedKmh: num(cardioRaw, 'speedKmh'),
              avgHr: num(cardioRaw, 'avgHr'),
            }
          : undefined,
      };
    }),
  };
}

export function normalizeMeasurement(
  raw: unknown,
): Omit<Measurement, 'label' | 'unit'> {
  const r = asApiRecord(raw);
  return {
    _id: normalizeId(r['_id']),
    client: normalizeId(r['client']),
    MeasurementId: normalizeId(r['MeasurementId']),
    value: num(r, 'value'),
    delta: num(r, 'delta'),
    date: normalizeDate(r['date']),
  };
}

export function normalizeWellness(
  raw: unknown,
): Omit<Wellness, 'label' | 'icon' | 'tone'> {
  const r = asApiRecord(raw);
  return {
    _id: normalizeId(r['_id']),
    clientId: normalizeId(r['clientId']),
    wellnessId: normalizeId(r['wellnessId']),
    value: num(r, 'value'),
    date: normalizeDate(r['date']),
  };
}

export function normalizeDailySteps(raw: unknown): DailySteps {
  const r = asApiRecord(raw);
  const goalRaw = r['goal'];
  const goal =
    goalRaw == null || goalRaw === ''
      ? undefined
      : num(r, 'goal');
  return {
    _id: normalizeId(r['_id']),
    clientId: normalizeId(r['clientId']),
    date: normalizeDate(r['date']),
    steps: num(r, 'steps'),
    ...(goal != null && !Number.isNaN(goal) ? { goal } : {}),
  };
}

export function normalizeProgressImage(raw: unknown): ProgressImage {
  const r = asApiRecord(raw);
  const pose = r['pose'];
  const createdAt = str(r, 'createdAt') || str(r, 'updatedAt');
  const date = normalizeDate(r['date']) || (createdAt ? createdAt.slice(0, 10) : '');
  return {
    _id: normalizeId(r['_id']),
    clientId: normalizeId(r['clientId']),
    image: str(r, 'image'),
    ...(isProgressImagePose(pose) ? { pose } : {}),
    ...(date ? { date } : {}),
    createdAt,
    updatedAt: str(r, 'updatedAt') || createdAt,
  };
}

export function normalizeTechnicalSpecifications(raw: unknown): TechnicalSpecifications {
  const r = asApiRecord(raw);
  return {
    _id: normalizeId(r['_id']),
    clientId: normalizeId(r['clientId']),
    personalHistory: mapStringGroup(r['personalHistory'], emptyPersonalHistory()),
    eatingHabits: mapStringGroup(r['eatingHabits'], emptyEatingHabits()),
    lifestyle: mapStringGroup(r['lifestyle'], emptyLifestyle()),
    exerciseHabits: mapStringGroup(r['exerciseHabits'], emptyExerciseHabits()),
    dailyRecall: normalizeDailyRecall(r['dailyRecall']),
    expectations: str(r, 'expectations'),
    laboralHabits: mapStringGroup(r['laboralHabits'], emptyLaboralHabits()),
    observations: str(r, 'observations'),
    createdAt: str(r, 'createdAt') || str(r, 'updatedAt'),
    updatedAt: str(r, 'updatedAt') || str(r, 'createdAt'),
  };
}

function mapStringGroup<T extends Record<string, string>>(raw: unknown, fallback: T): T {
  const r = asApiRecord(raw);
  const result = { ...fallback };
  for (const key of Object.keys(fallback)) {
    result[key as keyof T] = str(r, key) as T[keyof T];
  }
  return result;
}

function normalizeDailyRecall(raw: unknown): DailyRecall {
  const r = asApiRecord(raw);
  const result = emptyDailyRecall();
  for (const meal of DAILY_RECALL_MEALS) {
    result[meal.key] = mapStringGroup(r[meal.key], emptyDailyRecallEntry());
  }
  return result;
}

export type { MeasurementMaster };

export interface WellnessMaster {
  _id: string;
  key: string;
  label: string;
  icon: string;
  tone: string;
}

export function normalizeMeasurementMaster(raw: unknown): MeasurementMaster {
  const r = asApiRecord(raw);
  return {
    _id: normalizeId(r['_id']),
    key: str(r, 'key'),
    label: str(r, 'label'),
    unit: str(r, 'unit'),
    icon: str(r, 'icon'),
  };
}

export function normalizeWellnessMaster(raw: unknown): WellnessMaster {
  const r = asApiRecord(raw);
  return {
    _id: normalizeId(r['_id']),
    key: str(r, 'key'),
    label: str(r, 'label'),
    icon: str(r, 'icon'),
    tone: str(r, 'tone', 'gold'),
  };
}

export function enrichMeasurement(
  record: Omit<Measurement, 'label' | 'unit'>,
  masters: MeasurementMaster[],
): Measurement {
  const master = masters.find((m) => m._id === record.MeasurementId);
  return {
    ...record,
    label: master?.label ?? record.MeasurementId,
    unit: master?.unit ?? '',
  };
}

export function enrichWellness(
  record: Omit<Wellness, 'label' | 'icon' | 'tone'>,
  masters: WellnessMaster[],
): Wellness {
  const master =
    masters.find((m) => m._id === record.wellnessId) ??
    masters.find((m) => m.key === record.wellnessId);
  return {
    ...record,
    label: master?.label ?? 'Sensación',
    icon: master?.icon ?? '',
    tone: master?.tone ?? 'gold',
  };
}

export function latestMeasurements(records: Measurement[]): Measurement[] {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const seen = new Set<string>();
  const latest: Measurement[] = [];
  for (const record of sorted) {
    if (seen.has(record.MeasurementId)) continue;
    seen.add(record.MeasurementId);
    latest.push(record);
  }
  return latest;
}

/** Una fila por tipo del catálogo, con el último valor del cliente si existe. */
export function projectClientMeasurements(
  masters: MeasurementMaster[],
  records: Measurement[],
): Measurement[] {
  const latest = latestMeasurements(records);
  const byMasterId = new Map(latest.map((item) => [item.MeasurementId, item]));
  const catalog = [...masters]
    .filter((master) => master._id)
    .sort((a, b) => a.label.localeCompare(b.label, 'es'))
    .map((master) => {
      const record = byMasterId.get(master._id);
      if (record) {
        return { ...record, label: master.label, unit: master.unit };
      }
      return {
        _id: '',
        client: '',
        MeasurementId: master._id,
        label: master.label,
        unit: master.unit,
        value: 0,
        delta: 0,
        date: '',
      } satisfies Measurement;
    });

  const knownIds = new Set(masters.map((master) => master._id));
  const orphans = latest.filter(
    (item) => item.MeasurementId && !knownIds.has(item.MeasurementId),
  );
  return [...catalog, ...orphans];
}

export function latestWellness(records: Wellness[]): Wellness[] {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const seen = new Set<string>();
  const latest: Wellness[] = [];
  for (const record of sorted) {
    if (seen.has(record.wellnessId)) continue;
    seen.add(record.wellnessId);
    latest.push(record);
  }
  return latest;
}

/** Una fila por tipo del catálogo, con el último valor del cliente si existe. */
export function projectClientWellness(
  masters: WellnessMaster[],
  records: Wellness[],
): Wellness[] {
  const latest = latestWellness(records);
  const byMasterId = new Map(latest.map((item) => [item.wellnessId, item]));
  const catalog = [...masters]
    .filter((master) => master._id)
    .sort((a, b) => a.label.localeCompare(b.label, 'es'))
    .map((master) => {
      const record = byMasterId.get(master._id) ?? byMasterId.get(master.key);
      if (record) {
        return {
          ...record,
          wellnessId: master._id,
          label: master.label,
          icon: master.icon,
          tone: master.tone,
        };
      }
      return {
        _id: '',
        clientId: '',
        wellnessId: master._id,
        label: master.label,
        icon: master.icon,
        tone: master.tone,
        value: 0,
        date: '',
      } satisfies Wellness;
    });

  const knownIds = new Set(masters.flatMap((master) => [master._id, master.key]));
  const orphans = latest.filter(
    (item) => item.wellnessId && !knownIds.has(item.wellnessId),
  );
  return [...catalog, ...orphans];
}

export function lastDailyStepsChartDays(
  records: DailySteps[],
  days = 15,
): DailyStepsChartDay[] {
  const byDate = new Map<string, DailySteps>();
  for (const record of records) {
    const key = record.date.slice(0, 10);
    if (!key) continue;
    byDate.set(key, record);
  }

  const fallbackGoal = latestDailyStepsGoal(records) ?? 0;

  const today = new Date();
  today.setHours(12, 0, 0, 0);

  return Array.from({ length: days }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (days - 1 - index));
    const iso = toIsoDate(date);
    const record = byDate.get(iso);
    return {
      date: iso,
      label:
        index === 0 || date.getDate() === 1
          ? date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
          : String(date.getDate()),
      steps: record?.steps ?? 0,
      goal: fallbackGoal,
    };
  });
}

function toIsoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function asRecordArray(raw: unknown): ApiRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => asApiRecord(item));
}
