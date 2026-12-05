# T-27 live run, https://ilmu-hackathon.vercel.app/ (2026-12-05 ~05:27-05:31 UTC)
1. Headers: all 5 vercel.json headers present and byte-identical (headers.txt, scripted compare = True x5).
2. /api/plan, /api/telegram/link, /api/notify: ALL return HTTP 500 FUNCTION_INVOCATION_FAILED, including GET and a body with `name`
   (expected 405/400/503). Vercel ids: plan sin1::gk99q-1796448448868-5cde5e29b8a9, link sin1::fplhz-1796448450510-3ec1094ecc91,
   notify sin1::vbmbk-1796448451064-912b0481ad64. See api-probes.txt. Function crashes before the handler runs (env not involved).
   Logs not readable by qa (vercel CLI not logged in).
3. Onboarding walk (browser, stubbed camera): UI sent POST /api/plan, got 500, client fell back: "Your plan is ready", default plan,
   6 exercises + 2 breathing, 8 minutes. Fallback works.
4. Camera step: MediaPipe wasm + pose_landmarker_lite.task loaded from cdn.jsdelivr / storage.googleapis (CSP allowed), "Graph successfully started".
5. Console: 404 favicon.ico (on load); after the camera started, 2x CSP violation: connect-src https://odml.pa.googleapis.com/v1/log
   (MediaPipe usage log, blocked; securitypolicyviolation events captured); plus 500 from /api/plan.
6. Screen 13: "Telegram isn't set up yet..." + "Skip for now", no links, no t.me/undefined, no /api/telegram/link call.
7. Request bodies: only /api/plan was sent; body has enums only (ageBand, mobility, painAreas, activityLevel, usualExercise, usualDuration, level,
   sessionMinutes, language) + allowed library data. The test name "QAtestName" and phone +60123456789 appear in no request.
