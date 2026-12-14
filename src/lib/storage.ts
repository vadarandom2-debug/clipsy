import { get, set, del, keys } from 'idb-keyval';
import type { Project } from '../types';

const blobUrls = new Map<string, string>();

export async function saveMediaBlob(id: string, blob: Blob) {
  await set(`media:${id}`, blob);
  blobUrls.set(id, URL.createObjectURL(blob));
}

export async function getMediaUrl(id: string): Promise<string | undefined> {
  if (blobUrls.has(id)) return blobUrls.get(id);
  const blob = await get<Blob>(`media:${id}`);
  if (!blob) return undefined;
  const url = URL.createObjectURL(blob);
  blobUrls.set(id, url);
  return url;
}

export function cachedMediaUrl(id: string) {
  return blobUrls.get(id);
}

export async function deleteMediaBlob(id: string) {
  await del(`media:${id}`);
  const u = blobUrls.get(id);
  if (u) URL.revokeObjectURL(u);
  blobUrls.delete(id);
}

export async function saveProject(p: Project) {
  await set(`project:${p.id}`, p);
  await set('lastProject', p.id);
}

export async function loadLastProject(): Promise<Project | undefined> {
  const id = await get<string>('lastProject');
  return id ? get<Project>(`project:${id}`) : undefined;
}

export async function listProjects(): Promise<Project[]> {
  const all = (await keys()).filter((k) => String(k).startsWith('project:'));
  const ps = await Promise.all(all.map((k) => get<Project>(k)));
  return ps.filter(Boolean).sort((a, b) => b!.updatedAt - a!.updatedAt) as Project[];
}

export async function getMediaBlob(id: string): Promise<Blob | undefined> {
  return get<Blob>(`media:${id}`);
}
