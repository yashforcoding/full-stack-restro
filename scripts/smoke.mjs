#!/usr/bin/env node
/**
 * EMBER & SPICE — end-to-end API smoke test.
 *
 * Usage:
 *   1. Start the API (npm run dev, or npm run build && npm start).
 *   2. Run: npm run smoke
 *
 * Environment overrides:
 *   SMOKE_BASE_URL       default http://localhost:4600
 *   SMOKE_ADMIN_EMAIL    default ADMIN_EMAIL from server/.env
 *   SMOKE_ADMIN_PASSWORD default ADMIN_PASSWORD from server/.env
 *
 * The script creates one reservation request, confirms it, declines it and
 * leaves it declined (releasing the table). Run it against a development or
 * staging environment rather than a live reservation book.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function readEnvFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const values = {};
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const separator = line.indexOf('=');
      if (separator === -1) continue;
      const key = line.slice(0, separator).trim();
      let value = line.slice(separator + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      values[key] = value;
    }
    return values;
  } catch {
    return {};
  }
}

const fileEnv = readEnvFile(path.join(rootDir, 'server', '.env'));
const BASE_URL = (process.env.SMOKE_BASE_URL || 'http://localhost:4600').replace(/\/+$/, '');
const ADMIN_EMAIL = process.env.SMOKE_ADMIN_EMAIL || fileEnv.ADMIN_EMAIL || '';
const ADMIN_PASSWORD = process.env.SMOKE_ADMIN_PASSWORD || fileEnv.ADMIN_PASSWORD || '';
const COOKIE_NAME = 'es_admin_session';

let passed = 0;
const failures = [];

function check(condition, label, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  \x1b[32m✓\x1b[0m ${label}`);
  } else {
    failures.push(label);
    console.log(`  \x1b[31m✗ ${label}\x1b[0m${detail ? ` — ${detail}` : ''}`);
  }
}

function section(title) {
  console.log(`\n\x1b[1m${title}\x1b[0m`);
}

async function call(method, apiPath, { body, cookie } = {}) {
  let response;
  try {
    response = await fetch(`${BASE_URL}${apiPath}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    throw new Error(
      `Could not reach ${BASE_URL}${apiPath}. Is the API running? (${error instanceof Error ? error.message : error})`,
    );
  }

  const setCookies =
    typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : [response.headers.get('set-cookie')].filter(Boolean);

  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  return { status: response.status, json, setCookies };
}

function cookieFrom(setCookies, name) {
  for (const header of setCookies) {
    const [pair] = header.split(';');
    const eq = pair.indexOf('=');
    if (eq === -1) continue;
    if (pair.slice(0, eq).trim() === name) {
      return pair.slice(eq + 1).trim();
    }
  }
  return '';
}

function getISTToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function addDays(date, days) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

async function main() {
  console.log(`\nEMBER & SPICE smoke test → ${BASE_URL}`);

  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error(
      'Missing admin credentials. Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env or pass SMOKE_ADMIN_EMAIL / SMOKE_ADMIN_PASSWORD.',
    );
  }

  /* ------------------------------------------------------------------ */
  section('Health & public catalogue');
  const health = await call('GET', '/api/health');
  check(health.status === 200 && health.json?.success === true, 'GET /api/health returns 200');
  check(health.json?.data?.status === 'ok', 'Health status is ok');
  check(
    ['mongodb', 'memory'].includes(health.json?.data?.database),
    `Health reports data store (${health.json?.data?.database})`,
  );

  const slots = await call('GET', '/api/reservations/slots');
  check(
    slots.status === 200 &&
      Array.isArray(slots.json?.data?.slots) &&
      slots.json.data.slots.length === 16,
    'GET /api/reservations/slots lists 16 seating times',
  );
  check(slots.json?.data?.capacity === 6, 'Slot capacity is 6 active tables');
  check(slots.json?.data?.maxPartySize === 12, 'Max party size is 12');

  /* ------------------------------------------------------------------ */
  section('Route protection');
  const meAnon = await call('GET', '/api/admin/me');
  check(meAnon.status === 401 && meAnon.json?.success === false, 'GET /api/admin/me rejects anonymous requests (401)');

  const statsAnon = await call('GET', '/api/admin/stats');
  check(statsAnon.status === 401, 'GET /api/admin/stats rejects anonymous requests (401)');

  const listAnon = await call('GET', '/api/admin/reservations');
  check(listAnon.status === 401, 'GET /api/admin/reservations rejects anonymous requests (401)');

  const patchAnon = await call('PATCH', '/api/admin/reservations/000000000000000000000000/status', {
    body: { status: 'confirmed' },
  });
  check(patchAnon.status === 401, 'PATCH reservation status rejects anonymous requests (401)');

  const missingApi = await call('GET', '/api/does-not-exist');
  check(missingApi.status === 404 && missingApi.json?.code === 'not_found', 'Unknown API route returns JSON 404');

  /* ------------------------------------------------------------------ */
  section('Reservation validation');
  const today = getISTToday();
  const targetDate = addDays(today, 3);
  const pastDate = addDays(today, -1);

  const invalid = await call('POST', '/api/reservations', {
    body: {
      name: 'A',
      email: 'not-an-email',
      phone: 'abc',
      date: pastDate,
      time: '20:00',
      guests: 25,
    },
  });
  check(invalid.status === 422 && invalid.json?.code === 'validation_error', 'Invalid reservation is rejected (422)');
  const invalidErrors = invalid.json?.errors ?? {};
  check(Boolean(invalidErrors.name?.length), 'Validation reports the name field');
  check(Boolean(invalidErrors.email?.length), 'Validation reports the email field');
  check(Boolean(invalidErrors.phone?.length), 'Validation reports the phone field');
  check(Boolean(invalidErrors.date?.length), 'Validation reports the date field');
  check(Boolean(invalidErrors.guests?.length), 'Validation reports the guests field');

  const leadTime = await call('POST', '/api/reservations', {
    body: {
      name: 'Lead Time Check',
      email: 'leadtime@example.com',
      phone: '+91 98200 00001',
      date: today,
      time: '12:00',
      guests: 2,
    },
  });
  check(
    leadTime.status === 422 && Boolean(leadTime.json?.errors?.time?.length),
    'Same-day 12:00 seating is rejected by the lead-time rule',
  );

  const honeypot = await call('POST', '/api/reservations', {
    body: {
      name: 'Spam Bot',
      email: 'bot@example.com',
      phone: '+91 98200 00002',
      date: targetDate,
      time: '20:00',
      guests: 2,
      website: 'http://spam.example',
    },
  });
  check(honeypot.status === 422, 'Honeypot field rejects bot submissions');

  const badDate = await call('GET', `/api/reservations/availability?date=${addDays(today, 200)}`);
  check(badDate.status === 422, 'Availability outside the booking window is rejected (422)');

  /* ------------------------------------------------------------------ */
  section('Availability & booking');
  const availabilityBefore = await call('GET', `/api/reservations/availability?date=${targetDate}`);
  const beforeSlots = availabilityBefore.json?.data?.slots ?? [];
  check(
    availabilityBefore.status === 200 && beforeSlots.length === 16,
    `Availability for ${targetDate} returns 16 slots`,
  );
  check(
    beforeSlots.every(
      (slot) =>
        typeof slot.time === 'string' &&
        typeof slot.available === 'boolean' &&
        Number.isInteger(slot.remaining),
    ),
    'Each availability slot exposes time, available and remaining',
  );

  const chosen =
    beforeSlots.find((slot) => slot.available && slot.time === '20:00') ??
    beforeSlots.find((slot) => slot.available && slot.time >= '18:00') ??
    beforeSlots.find((slot) => slot.available);
  if (!chosen) {
    throw new Error(`No available seating slots remain on ${targetDate}; cannot continue the smoke test.`);
  }
  const remainingBefore = chosen.remaining;
  console.log(`  \x1b[2m→ Testing with ${chosen.time} on ${targetDate} (remaining before: ${remainingBefore})\x1b[0m`);

  const stamp = Date.now().toString(36);
  const guestEmail = `smoke.${stamp}@example.com`;
  const create = await call('POST', '/api/reservations', {
    body: {
      name: 'Meera Kapoor',
      email: guestEmail,
      phone: '+91 98200 12345',
      date: targetDate,
      time: chosen.time,
      guests: 2,
      specialRequests: 'Smoke test booking — corner table if possible.',
    },
  });
  const created = create.json?.data?.reservation;
  check(create.status === 201 && create.json?.success === true, 'POST /api/reservations creates a request (201)');
  check(Boolean(created?.reference) && /^ES-[A-Z0-9]{6}$/.test(created.reference), `Reference format is ES-XXXXXX (${created?.reference})`);
  check(created?.status === 'pending', 'New reservation starts as pending');
  check(created?.date === targetDate && created?.time === chosen.time && created?.guests === 2, 'Created reservation echoes date, time and party size');
  check(created?.email === undefined && created?.phone === undefined, 'Public create response omits private contact fields');

  if (!created?.reference) {
    throw new Error('Reservation creation failed; cannot continue the smoke test.');
  }

  const availabilityAfterCreate = await call('GET', `/api/reservations/availability?date=${targetDate}`);
  const afterCreateSlot = (availabilityAfterCreate.json?.data?.slots ?? []).find((slot) => slot.time === chosen.time);
  check(
    afterCreateSlot?.remaining === remainingBefore - 1,
    `Pending request holds a table (remaining ${remainingBefore} → ${afterCreateSlot?.remaining})`,
  );

  /* ------------------------------------------------------------------ */
  section('Admin authentication');
  const badLogin = await call('POST', '/api/admin/login', {
    body: { email: ADMIN_EMAIL, password: `${ADMIN_PASSWORD}-wrong` },
  });
  check(badLogin.status === 401 && badLogin.json?.code === 'invalid_credentials', 'Wrong password is rejected (401)');

  const badEmail = await call('POST', '/api/admin/login', {
    body: { email: 'nobody@example.com', password: ADMIN_PASSWORD },
  });
  check(badEmail.status === 401 && badEmail.json?.code === 'invalid_credentials', 'Unknown email is rejected (401)');

  const login = await call('POST', '/api/admin/login', {
    body: { email: ADMIN_EMAIL.toLowerCase(), password: ADMIN_PASSWORD },
  });
  const sessionCookie = cookieFrom(login.setCookies, COOKIE_NAME);
  const setCookieHeader = login.setCookies.find((header) => header.startsWith(`${COOKIE_NAME}=`)) ?? '';
  check(login.status === 200 && login.json?.data?.admin?.email === ADMIN_EMAIL.toLowerCase(), 'Admin login succeeds with bootstrap credentials');
  check(Boolean(sessionCookie) && sessionCookie.split('.').length === 3, 'Login issues a JWT session cookie');
  check(/HttpOnly/i.test(setCookieHeader), 'Session cookie is HttpOnly');
  check(/SameSite=Strict/i.test(setCookieHeader), 'Session cookie is SameSite=Strict');
  check(
    !/passwordHash|password/i.test(JSON.stringify(login.json ?? {})),
    'Login response never exposes password data',
  );

  if (!sessionCookie) {
    throw new Error('Admin login did not return a session cookie; cannot continue the smoke test.');
  }
  const cookie = `${COOKIE_NAME}=${sessionCookie}`;

  const me = await call('GET', '/api/admin/me', { cookie });
  check(me.status === 200 && me.json?.data?.admin?.role === 'admin', 'GET /api/admin/me returns the signed-in administrator');
  check(!/password/i.test(JSON.stringify(me.json ?? {})), 'Admin profile never exposes password data');

  /* ------------------------------------------------------------------ */
  section('Admin stats, listing & filtering');
  const statsBefore = await call('GET', '/api/admin/stats', { cookie });
  const stats = statsBefore.json?.data?.stats;
  check(statsBefore.status === 200 && typeof stats?.total === 'number', 'GET /api/admin/stats returns overview metrics');
  check(stats?.total >= 1 && stats?.pending >= 1, `Stats include the new pending request (pending: ${stats?.pending})`);
  check(Array.isArray(stats?.byDay) && stats.byDay.length === 7, 'Stats include a seven-day coverage series');
  check(
    stats?.byDay?.some((day) => day.date === targetDate) === true,
    `Seven-day series includes ${targetDate}`,
  );

  const searchPending = await call(
    'GET',
    `/api/admin/reservations?status=pending&search=${encodeURIComponent(created.reference)}`,
    { cookie },
  );
  const foundPending = (searchPending.json?.data?.items ?? []).find((item) => item.reference === created.reference);
  check(searchPending.status === 200 && Boolean(foundPending), 'Admin can search pending requests by reference');
  check(foundPending?.email === guestEmail && foundPending?.specialRequests?.includes('Smoke test'), 'Admin record includes full contact and request details');
  check(foundPending?.id && foundPending.id !== created.reference, 'Admin record exposes a separate opaque id');

  const dateFilter = await call(
    'GET',
    `/api/admin/reservations?status=pending&date=${targetDate}&search=${encodeURIComponent(guestEmail)}`,
    { cookie },
  );
  check(
    (dateFilter.json?.data?.items ?? []).some((item) => item.reference === created.reference),
    'Admin can filter requests by date and search email',
  );

  const wrongStatus = await call(
    'GET',
    `/api/admin/reservations?status=pending&search=${encodeURIComponent(created.reference)}`,
    { cookie: `${COOKIE_NAME}=tampered.token.value` },
  );
  check(wrongStatus.status === 401, 'Tampered session cookie is rejected (401)');

  /* ------------------------------------------------------------------ */
  section('Admin status workflow');
  const reservationId = foundPending?.id;
  if (!reservationId) {
    throw new Error('Could not resolve the created reservation id; cannot continue the smoke test.');
  }

  const confirm = await call('PATCH', `/api/admin/reservations/${encodeURIComponent(reservationId)}/status`, {
    cookie,
    body: { status: 'confirmed' },
  });
  check(confirm.status === 200 && confirm.json?.data?.reservation?.status === 'confirmed', 'PATCH status → confirmed');

  const availabilityAfterConfirm = await call('GET', `/api/reservations/availability?date=${targetDate}`);
  const confirmedSlot = (availabilityAfterConfirm.json?.data?.slots ?? []).find((slot) => slot.time === chosen.time);
  check(
    confirmedSlot?.remaining === remainingBefore - 1,
    'Confirmed reservation keeps holding its table',
  );

  const listedConfirmed = await call('GET', `/api/admin/reservations?status=confirmed&search=${encodeURIComponent(created.reference)}`, { cookie });
  check(
    (listedConfirmed.json?.data?.items ?? []).some((item) => item.reference === created.reference && item.status === 'confirmed'),
    'Confirmed request appears under the confirmed filter',
  );

  const notPending = await call('GET', `/api/admin/reservations?status=pending&search=${encodeURIComponent(created.reference)}`, { cookie });
  check((notPending.json?.data?.items ?? []).length === 0, 'Confirmed request no longer appears under the pending filter');

  const statsConfirmed = await call('GET', '/api/admin/stats', { cookie });
  check((statsConfirmed.json?.data?.stats?.confirmed ?? 0) >= 1, 'Stats reflect the confirmed reservation');

  const invalidStatus = await call('PATCH', `/api/admin/reservations/${encodeURIComponent(reservationId)}/status`, {
    cookie,
    body: { status: 'cancelled' },
  });
  check(invalidStatus.status === 422, 'Invalid status value is rejected (422)');

  const unknownId = await call('PATCH', '/api/admin/reservations/000000000000000000000000/status', {
    cookie,
    body: { status: 'confirmed' },
  });
  check(unknownId.status === 404, 'Unknown reservation id returns 404');

  const reject = await call('PATCH', `/api/admin/reservations/${encodeURIComponent(reservationId)}/status`, {
    cookie,
    body: { status: 'rejected' },
  });
  check(reject.status === 200 && reject.json?.data?.reservation?.status === 'rejected', 'PATCH status → rejected');

  const availabilityAfterReject = await call('GET', `/api/reservations/availability?date=${targetDate}`);
  const releasedSlot = (availabilityAfterReject.json?.data?.slots ?? []).find((slot) => slot.time === chosen.time);
  check(
    releasedSlot?.remaining === remainingBefore,
    `Declined request releases its table (remaining back to ${remainingBefore})`,
  );

  const reopen = await call('PATCH', `/api/admin/reservations/${encodeURIComponent(reservationId)}/status`, {
    cookie,
    body: { status: 'pending' },
  });
  check(reopen.status === 200 && reopen.json?.data?.reservation?.status === 'pending', 'PATCH status → pending (reopen)');

  const rejectAgain = await call('PATCH', `/api/admin/reservations/${encodeURIComponent(reservationId)}/status`, {
    cookie,
    body: { status: 'rejected' },
  });
  check(rejectAgain.status === 200 && rejectAgain.json?.data?.reservation?.status === 'rejected', 'Smoke reservation left released (rejected)');

  /* ------------------------------------------------------------------ */
  section('Slot capacity guard');
  // Find a date and seating that are completely open, well away from other checks.
  let capacityDate = '';
  let capacityTime = '';
  for (let offset = 40; offset <= 70 && !capacityTime; offset += 1) {
    const candidateDate = addDays(today, offset);
    const response = await call('GET', `/api/reservations/availability?date=${candidateDate}`);
    const openSlot = (response.json?.data?.slots ?? []).find(
      (slot) => slot.remaining === 6 && slot.available === true,
    );
    if (response.status === 200 && openSlot) {
      capacityDate = candidateDate;
      capacityTime = openSlot.time;
    }
  }
  if (!capacityTime) {
    throw new Error('Could not find an empty slot for the capacity check.');
  }

  let fillOk = true;
  for (let index = 0; index < 6; index += 1) {
    const filled = await call('POST', '/api/reservations', {
      body: {
        name: `Capacity Check ${index + 1}`,
        email: `capacity.${stamp}.${index + 1}@example.com`,
        phone: '+91 98200 55555',
        date: capacityDate,
        time: capacityTime,
        guests: 2,
        specialRequests: 'Capacity smoke check',
      },
    });
    if (filled.status !== 201) fillOk = false;
  }
  check(fillOk, `Six requests can fill ${capacityTime} on ${capacityDate}`);

  const fullAvailability = await call('GET', `/api/reservations/availability?date=${capacityDate}`);
  const fullSlot = (fullAvailability.json?.data?.slots ?? []).find((slot) => slot.time === capacityTime);
  check(
    fullSlot?.available === false && fullSlot?.remaining === 0,
    `Filled slot reports available=false and remaining=0 (remaining: ${fullSlot?.remaining})`,
  );

  const overflow = await call('POST', '/api/reservations', {
    body: {
      name: 'Overflow Check',
      email: `capacity.${stamp}.overflow@example.com`,
      phone: '+91 98200 55556',
      date: capacityDate,
      time: capacityTime,
      guests: 2,
    },
  });
  check(
    overflow.status === 409 && overflow.json?.code === 'slot_unavailable',
    'Seventh request for a full slot is rejected (409 slot_unavailable)',
  );

  // Release the capacity test bookings so the reservation book is left as found.
  const capacityList = await call(
    'GET',
    `/api/admin/reservations?limit=50&date=${capacityDate}&search=${encodeURIComponent(`capacity.${stamp}.`)}`,
    { cookie },
  );
  const capacityIds = (capacityList.json?.data?.items ?? []).map((item) => item.id);
  let releasedOk = capacityIds.length === 6;
  for (const id of capacityIds) {
    const release = await call('PATCH', `/api/admin/reservations/${encodeURIComponent(id)}/status`, {
      cookie,
      body: { status: 'rejected' },
    });
    if (release.status !== 200) releasedOk = false;
  }
  check(releasedOk, 'Capacity test bookings are released afterwards');
  const afterCapacity = await call('GET', `/api/reservations/availability?date=${capacityDate}`);
  const restoredSlot = (afterCapacity.json?.data?.slots ?? []).find((slot) => slot.time === capacityTime);
  check(
    restoredSlot?.remaining === 6 && restoredSlot?.available === true,
    'Slot reopens once the capacity test bookings are declined',
  );

  /* ------------------------------------------------------------------ */
  section('Logout');
  const logout = await call('POST', '/api/admin/logout', { cookie });
  const clearedHeader = logout.setCookies.find((header) => header.startsWith(`${COOKIE_NAME}=`)) ?? '';
  check(logout.status === 200 && logout.json?.success === true, 'POST /api/admin/logout succeeds');
  check(
    /Expires=Thu, 01 Jan 1970|Max-Age=0/i.test(clearedHeader),
    'Logout sends an expired cookie to clear the session',
  );

  const meAfterLogout = await call('GET', '/api/admin/me');
  check(meAfterLogout.status === 401, 'Protected routes reject requests after the cookie is cleared');

  /* ------------------------------------------------------------------ */
  console.log(`\n\x1b[1mResult:\x1b[0m ${passed} passed, ${failures.length} failed`);
  if (failures.length > 0) {
    console.error('\nFailed checks:');
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exitCode = 1;
  } else {
    console.log('\x1b[32mAll smoke checks passed.\x1b[0m');
  }
}

main().catch((error) => {
  console.error(`\n\x1b[31mSmoke test aborted:\x1b[0m ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});
