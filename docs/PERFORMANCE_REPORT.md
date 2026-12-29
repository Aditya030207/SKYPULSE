# Performance and compatibility
Local Vite production preview on Apple M4, Chrome 159.0.8154.113 headless, ANGLE Metal. Timed using Playwright wall clock to visible menu and first HUD, then 100 requestAnimationFrame intervals per preset at the Emerald checkpoint, 1280 × 720 viewport after warm-up. Menu appeared in 196 ms and New Game to first HUD took 307 ms. See evidence/chrome.json. Network latency on public hosting is unknown.

| Preset | Render pixels | Shadow map | Mean FPS | Median / p95 ms |
|---|---|---|---|---|
| Low | 947 × 532 | off | 60 | 16.7 / 16.7 |
| Medium | 1177 × 662 | 1024 | 60 | 16.7 / 16.8 |
| High | 1280 × 720 | 2048 | 60 | 16.7 / 16.8 |
| Ultra | 1280 × 720 | 3072 | 60 | 16.7 / 16.8 |

Device pixel ratio 1 constrained High and Ultra to the same pixel count. Grass, particles and shadow resolution change with the preset. Static geometry is batched per island. Distant meshes lose detail and cast no shadows. The minified JavaScript bundle includes Jolt WebAssembly and measures 4.29 MB, or 1.14 MB with gzip. This exceeds Vite’s 500 kB warning threshold. The offline exporter requires one entry module. The static build is about 11 MB. Mesh creation is synchronous on region entry, with a possible short pause. No extended heap, triangle count, thermal or slow-network benchmark has been completed. These frame samples do not measure the boss fight or guarantee a minimum frame rate.
