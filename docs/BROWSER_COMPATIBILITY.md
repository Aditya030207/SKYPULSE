# Desktop browser coverage
Playwright opening tests cover menu, key remap and reset, invert Y, mute toggle, WASD, grapple, relay, attacks, gear, resize, pause, continue, save reload, new game confirmation and timed mode start and exit. See evidence/*.json.

| Engine | Coverage |
|---|---|
| Installed Chrome 159 | Opening flow, pointer lock, all graphics presets and separate complete scripted campaign. The Open World tests cover all nine districts and progression across both heroes in Chrome. Standalone HTML passed opening, persistence and full offline campaign checks. |
| Installed Edge 159 | Opening flow and pointer lock |
| Playwright Firefox 162 | Opening flow and pointer lock with isolated writable profile |
| Playwright WebKit 27.2 | Opening flow with pointer capture unavailable |
| Safari application | Untested. WebKit coverage is a partial proxy only. |

Use Chrome or Edge with hardware acceleration. No testing on mobile or embedded contest surfaces.
