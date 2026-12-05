(() => {
  const withChat = !sessionStorage.getItem('qa_nochat');
  const profile = { name: 'Mei', language: 'en', ageBand: '70-79', mobility: 'independent', painAreas: [], activityLevel: '1-2', usualExercise: [], usualDuration: 'none', fellPast12m: false,
    screening: { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false }, doctorCleared: false, schedule: { time: '09:00', days: [1,3,5] }, sessionMinutes: 5,
    emergencyContact: { name: 'Sarah', relationship: 'daughter', phone: '+60123456789', ...(withChat ? { telegramChatId: 123456 } : {}) }, cameraConsent: true, createdAt: new Date().toISOString() };
  const routine = { items: [{ exerciseId: 'arm_raise', reps: 8 }], message: 'Hi {name}', source: 'default', createdAt: new Date().toISOString() };
  if (!localStorage.getItem('eec.v1') || sessionStorage.getItem('qa_reseed')) localStorage.setItem('eec.v1', JSON.stringify({ profile, routine, sessions: [] }));
  window.__qa = { notify: [], spoken: [] };
  const c = document.createElement('canvas'); c.width = 320; c.height = 240; const g = c.getContext('2d');
  setInterval(() => { g.fillStyle = '#345'; g.fillRect(0, 0, 320, 240); }, 100);
  navigator.mediaDevices.getUserMedia = async () => c.captureStream(15);
  const sp = window.speechSynthesis; const orig = sp.speak.bind(sp);
  sp.speak = (u) => { window.__qa.spoken.push({ t: Math.round(performance.now()), text: u.text }); };
  const of = window.fetch.bind(window);
  window.fetch = async (url, opts) => {
    if (String(url).includes('/api/notify')) { window.__qa.notify.push({ t: Math.round(performance.now()), body: JSON.parse(opts.body) }); return new Response('{"ok":true}', { status: 200 }); }
    return of(url, opts);
  };
})();
