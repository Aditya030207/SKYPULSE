import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
// Keep source GLBs for authoring and file exports. The static build emits
// compressed copies so neither host needs a custom response header.
export async function model(url: string) {
  const loader = new GLTFLoader();
  if (
    import.meta.env.DEV ||
    url.startsWith("data:") ||
    !globalThis.DecompressionStream
  )
    return loader.loadAsync(url);
  try {
    const resource = await fetch(url.replace(/\?.*$/, "") + ".gz");
    if (!resource.ok) return loader.loadAsync(url);
    const bytes = await resource.arrayBuffer();
    const raw =
      new Uint8Array(bytes)[0] === 31
        ? await new Response(
            new Blob([bytes])
              .stream()
              .pipeThrough(new DecompressionStream("gzip")),
          ).arrayBuffer()
        : bytes;
    return await loader.parseAsync(raw, "");
  } catch {
    return loader.loadAsync(url);
  }
}
