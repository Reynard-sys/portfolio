// Runs on the phone every so often while the app is closed. It asks how many things are waiting
// and shows one grouped notification for each kind. The database holds back whatever came in at night.
const read = (key) => {
  try {
    const found = CapacitorKV.get(key);
    return (found && found.value) || '';
  } catch (e) {
    return '';
  }
};

addEventListener('setup', (resolve, reject, args) => {
  for (const key of ['url', 'key', 'device', 'luma', 'notes']) CapacitorKV.set(key, String(args[key]));
  if (!read('since')) CapacitorKV.set('since', new Date().toISOString());
  resolve();
});

addEventListener('forget', (resolve) => {
  CapacitorKV.remove('device');
  CapacitorKV.remove('since');
  resolve();
});

addEventListener('check', async (resolve, reject) => {
  try {
    const device = read('device');
    if (!device) return resolve();
    const response = await fetch(`${read('url')}/rest/v1/rpc/phone_alerts`, {
      method: 'POST',
      headers: { apikey: read('key'), 'content-type': 'application/json' },
      body: JSON.stringify({ device, since: read('since') }),
    });
    if (!response.ok) return reject(`status ${response.status}`);
    const [found] = await response.json();
    if (!found) return resolve();
    const show = [];
    if (found.luma > 0 && read('luma') === 'true') {
      show.push({ id: 2, title: 'Changes on your Luma', body: found.luma === 1 ? 'One event is new or changed.' : `${found.luma} events are new or changed.` });
    }
    if (found.notes > 0 && read('notes') === 'true') {
      show.push({ id: 3, title: 'New from visitors', body: found.notes === 1 ? 'One comment or goal tip is waiting.' : `${found.notes} comments and goal tips are waiting.` });
    }
    if (show.length) CapacitorNotifications.schedule(show.map((n) => ({ ...n, scheduleAt: new Date(Date.now() + 1000) })));
    CapacitorKV.set('since', found.checked_at);
    resolve();
  } catch (error) {
    reject(error);
  }
});
