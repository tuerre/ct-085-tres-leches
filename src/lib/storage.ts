/**
 * Guardado local (localStorage). Sin base de datos ni login: los datos quedan
 * en el dispositivo de quien inspecciona. Todo con try/catch porque el
 * almacenamiento puede estar lleno o bloqueado (modo privado).
 */
import type { Inspection } from "./types";

const KEY = "toctoc:inspecciones:v1";
const CURRENT = "toctoc:actual:v1";

function readAll(): Inspection[] {
  try {
    const raw = localStorage.getItem(KEY);
    const data: unknown = raw ? JSON.parse(raw) : [];
    // Datos dañados o de otra versión no deben tumbar la app.
    return Array.isArray(data) ? (data as Inspection[]).filter((i) => i && Array.isArray(i.tiles)) : [];
  } catch {
    return [];
  }
}

function writeAll(list: Inspection[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function listInspections(): Inspection[] {
  return readAll().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getInspection(id: string): Inspection | null {
  return readAll().find((i) => i.id === id) ?? null;
}

/** Guarda (o reemplaza) una inspección. Devuelve false si no se pudo guardar. */
export function saveInspection(insp: Inspection): boolean {
  const list = readAll().filter((i) => i.id !== insp.id);
  list.push({ ...insp, updatedAt: new Date().toISOString() });
  if (writeAll(list)) return true;
  // Si no cabe, quitar el audio de las inspecciones más antiguas y reintentar.
  const trimmed = list.map((i) =>
    i.id === insp.id ? i : { ...i, tiles: i.tiles.map((t) => (t.result ? { ...t, result: { ...t.result, audio: undefined } } : t)) },
  );
  return writeAll(trimmed);
}

export function deleteInspection(id: string): void {
  writeAll(readAll().filter((i) => i.id !== id));
  if (getCurrentId() === id) setCurrentId(null);
}

export function getCurrentId(): string | null {
  try {
    return localStorage.getItem(CURRENT);
  } catch {
    return null;
  }
}

export function setCurrentId(id: string | null): void {
  try {
    if (id) localStorage.setItem(CURRENT, id);
    else localStorage.removeItem(CURRENT);
  } catch {
    /* sin almacenamiento: la app sigue funcionando en memoria */
  }
}

export function getCurrentInspection(): Inspection | null {
  const id = getCurrentId();
  return id ? getInspection(id) : null;
}

export function newId(): string {
  return `insp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
