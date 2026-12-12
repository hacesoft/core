# GPX — Core 0.31.0 shared API

[Česká verze](../cz/TRACKS.md)

`window.HcSharedAppCore.tracks` is an additive API v1 service independently implemented by HaCeSOFT.

- `parse(sXml)` returns tracks `{name, segments}` with points `{lat,lon,ele,time}` (degrees, metres, UTC milliseconds). Missing elevation/time is null. Supports GPX 1.0/1.1 tracks and routes, including unnamespaced GPX; standalone waypoints are not tracks.
- `distance(oA,oB)` returns metres using spherical approximation.
- `analyze(oTrack)` returns distance, cumulative ascent/descent, min/max elevation, duration in seconds, point count and cumulative distance profile. No distance or time is counted across segment boundaries. Ascent/descent are unfiltered; duration sums available nonnegative time intervals and is not moving time. Partial data yields partial statistics.
- `sample(aPoints,nLimit)` returns a uniform sample preserving endpoints; no geometric error guarantee and no mutation.
- `maxBytes`: 8 MiB; `maxPoints`: 100,000 per file. Errors: `GPX_INVALID`, `GPX_EMPTY`, `GPX_LIMIT`. DTD/entity declarations rejected. No network or storage side effects.

Example: `const aTracks = window.HcSharedAppCore.tracks.parse(sXml); const oStats = window.HcSharedAppCore.tracks.analyze(aTracks[0]);`

## FIT (0.31.1)

`parseFit(oBuffer)` and `parseFile(oFile,sName)` support FIT and GPX. Single FIT data section, CRC, both byte orders and compressed timestamps; unknown/developer fields skipped. GPS points may contain speed (m/s), heartRate, cadence, power (W), temperature (°C), recordedDistance (m); missing values are null. Session/lap summaries and activities without GPS not supported yet. Specification: https://developer.garmin.com/fit/protocol/ .


### Unfinished FIT recovery
Only a 14-byte header with size 0xfffffff0 and matching CRC, first data message File ID Activity, complete records through EOF and at least two GPS points. Without final CRC payload integrity and completeness are unverified. Original remains unchanged. Other invalid files are rejected.


`tracks.archiveFiles(blob)` is an async iterator of `{name, file}` or `{name, error}` for ZIP GPX/FIT members. Validates central/local headers, ranges, CRC32 and safe paths. Limits: 32 MiB archive, 512 members, 64 supported files, 24 MiB expanded and 8 MiB per member. Nested ZIP, ZIP64 and encrypted GPX/FIT members are unsupported. No network access.


### FIT summary (0.31.4)
Optional `Track.summary` is provided for validated FIT with exactly one session message (18). `start` UTC ms, `duration` timer seconds, `elapsed` elapsed seconds, `distance` metres, `gain` and `loss` metres, `calories` kcal. Missing or invalid fields are null. Recovered FIT and multiple-session files omit the summary. Existing `tracks.analyze` is unchanged. Public FIT reference: https://developer.garmin.com/fit/file-types/activity/ .


### Recording interruptions (Core 0.31.5 / Navigation 1.1.10)
FIT samples may carry `timerBreakBefore` at a recorded timer-pause boundary. The default FIT chart connects adjacent recorded samples; missing measurements remain gaps. Show recording interruptions highlights timer boundaries, GPS availability transitions, segment boundaries and estimated time gaps (greater than 15 s and five times the median positive sample interval). These do not prove a physical stop or signal loss. The original, map geometry and device summary remain unchanged.


### Elevation correction
Disabled by default. Explicitly enable the Mapy.com terrain model in ride detail (GPS coordinates are sent to the provider and API credits are consumed). Core uses its server-side key, authenticated POST `/api/v1/maps/elevation`, batches up to 128 points, 8192 distinct coordinates per track and shared Redis rate limits. Results remain in page memory only, without persistent caching, changes to original data or other metrics. GPS-less samples have no terrain elevation. Incomplete model results reject the correction. Ascent/descent sum consecutive differences within GPS segments, without extra smoothing. Ground elevation may differ at bridges and tunnels. Source: https://developer.mapy.com/rest-api-mapy-cz/function/elevation-api/ .
