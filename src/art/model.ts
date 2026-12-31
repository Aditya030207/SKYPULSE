import { REALISM_CONFIG } from "../realism";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
declare const __MODEL_PARTS__: Record<string, string[]>;
const cache = new Map<string, Promise<ArrayBuffer>>();
const complete = new Set<string>();
export function modelProgress() {
  return [complete.size, Object.values(__MODEL_PARTS__).flat().length];
}
async function piece(path: string) {
  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      REALISM_CONFIG.streaming.timeoutMs,
    );
    try {
      const response = await fetch(path, { signal: controller.signal });
      if (!response.ok) throw new Error("Missing model data");
      const data = await response.arrayBuffer();
      complete.add(path);
      return data;
    } catch (error) {
      if (attempt >= REALISM_CONFIG.streaming.retries) throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}
async function unpack(url: string) {
  const file = url.split("/").pop()!.split("?")[0],
    names = __MODEL_PARTS__[file];
  const parts: ArrayBuffer[] = [];
  let cursor = 0;
  async function worker() {
    while (cursor < names.length) {
      const i = cursor++;
      parts[i] = await piece(url.slice(0, url.lastIndexOf("/") + 1) + names[i]);
    }
  }
  // Limit parallel requests, including on low-bandwidth HTTP/2 connections.
  await Promise.all(
    Array.from({ length: REALISM_CONFIG.streaming.parallelPerModel }, worker),
  );
  return new Response(
    new Blob(parts).stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}
export async function model(url: string) {
  const loader = new GLTFLoader();
  if (
    import.meta.env.DEV ||
    url.startsWith("data:") ||
    !globalThis.DecompressionStream
  )
    return loader.loadAsync(url);
  if (!cache.has(url)) cache.set(url, unpack(url));
  try {
    return await loader.parseAsync(await cache.get(url)!, "");
  } catch {
    cache.delete(url);
    return loader.loadAsync(url);
  }
}
