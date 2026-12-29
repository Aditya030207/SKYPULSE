# Mix
Unlock on gesture. Use original Sound instrumentals with environmental wind and separate master, music, ambience and effect buses. Give each action its own dynamic envelope. Prioritize attack warnings over footsteps, with stereo direction relative to the camera. Keep radio text silent for clarity. Use the exploration theme for homecoming.

## Delivered cues
Sound produced home (menu, Crown approach and finale), flight (Emerald), forge (Ironhaven), storm (Stormbelt), leviathan (final battle), wind (ambient bed), arc (grapple), blade (swing) and burst (impact and shockwave). The music loops crossfade by ramping channel gains on chapter changes. Position and speed alter pan, gain and wind. Fire, footsteps, landings, alerts, pickups and interface signals are short Web Audio oscillator envelopes. There is no voice track. The four volume controls are independent. Source WAVs are retained locally outside the distributable archive. See scripts/trailer.sh for the trailer mix.

## Open World

The city mix in `src/realm/acoustics.ts` filters a shared noise loop. Ambient volume controls the low city rumble and wind. Height rolls off the rumble and brightens the wind. Full three-axis speed adds wind pressure. Effects volume controls the launch sweep, metal catch and load-dependent cable noise. An interrupted launch never plays the catch. The controller uses the existing AudioContext and drops the city channels on pause and exit. Settings live under `REALISM_CONFIG.audio`.
