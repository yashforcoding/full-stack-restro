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
const CUSTOMER_COOKIE_NAME = 'es_customer_session';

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

function upcomingBirthdayDate(daysAhead, yearsBack = 30) {
  const value = new Date(`${addDays(getISTToday(), daysAhead)}T12:00:00Z`);
  value.setUTCFullYear(value.getUTCFullYear() - yearsBack);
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
  section('Customer authentication & account');
  const customerMeAnon = await call('GET', '/api/customer/me');
  check(customerMeAnon.status === 401, 'GET /api/customer/me rejects anonymous requests (401)');

  const customerReservationsAnon = await call('GET', '/api/customer/reservations');
  check(customerReservationsAnon.status === 401, 'GET /api/customer/reservations rejects anonymous requests (401)');

  const adminOnCustomer = await call('GET', '/api/customer/me', { cookie });
  check(adminOnCustomer.status === 401, 'Admin session cannot access customer endpoints (401)');

  const badRegister = await call('POST', '/api/customer/register', {
    body: { name: 'A', email: 'not-an-email', phone: 'abc', password: 'short' },
  });
  check(
    badRegister.status === 422 &&
      Boolean(badRegister.json?.errors?.name?.length) &&
      Boolean(badRegister.json?.errors?.email?.length) &&
      Boolean(badRegister.json?.errors?.phone?.length) &&
      Boolean(badRegister.json?.errors?.password?.length),
    'Invalid customer registration is rejected field by field (422)',
  );

  const customerPassword = 'EmberTable#2026';
  const register = await call('POST', '/api/customer/register', {
    body: {
      name: 'Meera Kapoor',
      email: guestEmail,
      phone: '+91 98200 12345',
      password: customerPassword,
    },
  });
  const customerCookie = cookieFrom(register.setCookies, CUSTOMER_COOKIE_NAME);
  const customerSetCookie = register.setCookies.find((header) => header.startsWith(`${CUSTOMER_COOKIE_NAME}=`)) ?? '';
  check(
    register.status === 201 &&
      register.json?.data?.customer?.email === guestEmail &&
      register.json?.success === true,
    'POST /api/customer/register creates an account (201)',
  );
  check(
    Boolean(customerCookie) && customerCookie.split('.').length === 3,
    'Registration issues a customer JWT cookie',
  );
  check(/HttpOnly/i.test(customerSetCookie), 'Customer session cookie is HttpOnly');
  check(/SameSite=Strict/i.test(customerSetCookie), 'Customer session cookie is SameSite=Strict');
  check(
    !/passwordHash|"password"/i.test(JSON.stringify(register.json ?? {})),
    'Registration response never exposes password data',
  );

  const duplicateRegister = await call('POST', '/api/customer/register', {
    body: {
      name: 'Another Meera',
      email: guestEmail.toUpperCase(),
      phone: '+91 98200 12345',
      password: customerPassword,
    },
  });
  check(
    duplicateRegister.status === 409 && duplicateRegister.json?.code === 'email_taken',
    'Duplicate email registration is prevented (409 email_taken)',
  );

  const badCustomerLogin = await call('POST', '/api/customer/login', {
    body: { email: guestEmail, password: `${customerPassword}-wrong` },
  });
  check(
    badCustomerLogin.status === 401 && badCustomerLogin.json?.code === 'invalid_credentials',
    'Customer login rejects a wrong password (401)',
  );

  const customerLogin = await call('POST', '/api/customer/login', {
    body: { email: guestEmail, password: customerPassword },
  });
  const loginCustomerCookie = cookieFrom(customerLogin.setCookies, CUSTOMER_COOKIE_NAME);
  check(
    customerLogin.status === 200 && Boolean(loginCustomerCookie),
    'Customer login succeeds and issues a session cookie',
  );
  const customerCookieHeader = `${CUSTOMER_COOKIE_NAME}=${loginCustomerCookie || customerCookie}`;
  const customerMe = await call('GET', '/api/customer/me', { cookie: customerCookieHeader });
  check(
    customerMe.status === 200 && customerMe.json?.data?.customer?.email === guestEmail,
    'GET /api/customer/me returns the signed-in customer',
  );
  check(
    !/passwordHash|"password"/i.test(JSON.stringify(customerMe.json ?? {})),
    'Customer profile never exposes password data',
  );

  const customerOnAdmin = await call('GET', '/api/admin/me', { cookie: customerCookieHeader });
  check(customerOnAdmin.status === 401, 'Customer session cannot access admin endpoints (401)');

  const customerBooking = await call('POST', '/api/reservations', {
    cookie: customerCookieHeader,
    body: {
      name: 'Meera Kapoor',
      email: guestEmail,
      phone: '+91 98200 12345',
      date: targetDate,
      time: chosen.time,
      guests: 2,
      specialRequests: 'Customer account smoke booking',
    },
  });
  const customerBookingRef = customerBooking.json?.data?.reservation?.reference;
  check(
    customerBooking.status === 201 && Boolean(customerBookingRef),
    'Signed-in customer can create a reservation (201)',
  );

  const customerBookings = await call('GET', '/api/customer/reservations', {
    cookie: customerCookieHeader,
  });
  const customerBookingItems = customerBookings.json?.data?.reservations ?? [];
  check(
    customerBookings.status === 200 &&
      customerBookingItems.some((item) => item.reference === customerBookingRef),
    'New reservation appears in the customer’s own reservation list',
  );
  check(
    !customerBookingItems.some((item) => item.reference === created.reference),
    'Old guest booking is not claimed by registering with the same email',
  );

  const secondEmail = `smoke.customer.${stamp}@example.com`;
  const secondRegister = await call('POST', '/api/customer/register', {
    body: {
      name: 'Rohan Mehta',
      email: secondEmail,
      phone: '+91 98200 54321',
      password: customerPassword,
    },
  });
  const secondCookie = cookieFrom(secondRegister.setCookies, CUSTOMER_COOKIE_NAME);
  const secondBookings = await call('GET', '/api/customer/reservations', {
    cookie: `${CUSTOMER_COOKIE_NAME}=${secondCookie}`,
  });
  check(
    secondRegister.status === 201 &&
      secondBookings.status === 200 &&
      (secondBookings.json?.data?.reservations ?? []).length === 0,
    'Another customer cannot view reservations belonging to a different account',
  );

  /* ------------------------------------------------------------------ */
  section('CRM access, profile & segmentation');
  const crmAnon = await call('GET', '/api/admin/crm/overview');
  check(
    crmAnon.status === 401 && crmAnon.json?.code === 'unauthorized',
    'GET /api/admin/crm/overview rejects anonymous requests (401)',
  );
  const crmCustomerAccess = await call('GET', '/api/admin/crm/overview', {
    cookie: customerCookieHeader,
  });
  check(
    crmCustomerAccess.status === 401,
    'Customer session cannot access CRM admin endpoints (401)',
  );

  const meeraMeBefore = await call('GET', '/api/customer/me', {
    cookie: customerCookieHeader,
  });
  check(
    meeraMeBefore.status === 200 &&
      !('adminNotes' in (meeraMeBefore.json?.data?.customer ?? {})) &&
      !('tags' in (meeraMeBefore.json?.data?.customer ?? {})),
    'Customer profile omits internal admin notes and tags',
  );

  const profileWithoutConsent = await call('PATCH', '/api/customer/me', {
    cookie: customerCookieHeader,
    body: { dietaryPreferences: 'Vegetarian' },
  });
  check(
    profileWithoutConsent.status === 422 &&
      Boolean(profileWithoutConsent.json?.errors?.personalizationConsent?.length),
    'Storing preferences without consent is rejected (422)',
  );

  const profileFutureDob = await call('PATCH', '/api/customer/me', {
    cookie: customerCookieHeader,
    body: { personalizationConsent: true, dateOfBirth: addDays(today, 5) },
  });
  check(
    profileFutureDob.status === 422 && Boolean(profileFutureDob.json?.errors?.dateOfBirth?.length),
    'Future birth date is rejected (422)',
  );

  const profileBadPhoto = await call('PATCH', '/api/customer/me', {
    cookie: customerCookieHeader,
    body: { personalizationConsent: true, profilePhoto: 'javascript:alert(1)' },
  });
  check(
    profileBadPhoto.status === 422 && Boolean(profileBadPhoto.json?.errors?.profilePhoto?.length),
    'Unsafe profile photo value is rejected (422)',
  );

  const celebrationDob = upcomingBirthdayDate(5);
  const photoDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZQmcAAAAASUVORK5CYII=';
  const profileUpdate = await call('PATCH', '/api/customer/me', {
    cookie: customerCookieHeader,
    body: {
      personalizationConsent: true,
      profilePhoto: photoDataUrl,
      dateOfBirth: celebrationDob,
      anniversary: null,
      dietaryPreferences: 'Vegetarian',
      foodAllergies: 'Tree nuts',
      favouriteCuisine: 'Coastal Indian',
      preferredSeating: 'Window table',
    },
  });
  const updatedMeera = profileUpdate.json?.data?.customer;
  check(
    profileUpdate.status === 200 &&
      updatedMeera?.dietaryPreferences === 'Vegetarian' &&
      updatedMeera?.foodAllergies === 'Tree nuts' &&
      updatedMeera?.dateOfBirth === celebrationDob &&
      updatedMeera?.profilePhoto === photoDataUrl &&
      updatedMeera?.personalizationConsent === true &&
      Boolean(updatedMeera?.personalizationConsentAt),
    'Customer can save consented optional preferences, photo and dates',
  );

  const crmOverview = await call('GET', '/api/admin/crm/overview', { cookie });
  const overview = crmOverview.json?.data?.overview;
  check(
    crmOverview.status === 200 &&
      overview?.totals?.totalCustomers >= 2 &&
      overview?.totals?.newCustomersThisMonth >= 2,
    'CRM overview returns real registered customer totals',
  );
  check(
    typeof overview?.totals?.repeatCustomers === 'number' &&
      typeof overview?.totals?.vipCustomers === 'number' &&
      typeof overview?.totals?.upcomingReservationCustomers === 'number',
    'CRM overview exposes repeat, VIP and upcoming-booking counts',
  );
  check(
    overview?.segments &&
      ['new', 'regular', 'vip', 'inactive', 'celebration'].every(
        (key) => typeof overview.segments[key] === 'number',
      ) &&
      overview.segments.new >= 2 &&
      overview.segments.celebration >= 1,
    'Segments include new and upcoming-celebration guests',
  );
  check(
    overview?.registrationTrend?.length === 6 &&
      overview.registrationTrend.every(
        (bucket) => typeof bucket.month === 'string' && typeof bucket.count === 'number',
      ) &&
      overview?.reservationTrend?.length === 6 &&
      overview.reservationTrend.every(
        (bucket) =>
          typeof bucket.total === 'number' &&
          typeof bucket.confirmed === 'number' &&
          typeof bucket.pending === 'number' &&
          typeof bucket.rejected === 'number',
      ),
    'Registration and reservation trends return six monthly buckets',
  );
  check(
    Array.isArray(overview?.recentCustomers) &&
      Array.isArray(overview?.upcomingCelebrations) &&
      Array.isArray(overview?.pendingClaims) &&
      typeof overview?.newVsReturning?.newCustomers === 'number' &&
      typeof overview?.newVsReturning?.returningCustomers === 'number',
    'CRM overview includes recent customers, celebrations, claims and new-vs-returning',
  );

  const meeraSearch = await call(
    'GET',
    `/api/admin/crm/customers?search=${encodeURIComponent(guestEmail)}`,
    { cookie },
  );
  const meeraItem = (meeraSearch.json?.data?.items ?? []).find(
    (item) => item.email === guestEmail,
  );
  const meeraId = meeraItem?.id;
  check(
    meeraSearch.status === 200 &&
      Boolean(meeraId) &&
      meeraItem?.name === 'Meera Kapoor' &&
      meeraItem?.metrics?.totalReservations === 1 &&
      meeraItem?.metrics?.nonRejectedReservations === 1,
    'CRM customer search finds the registered guest with real linked metrics',
  );
  check(
    Array.isArray(meeraItem?.tags) &&
      meeraItem.tags.length === 0 &&
      !/passwordHash|"password"/i.test(JSON.stringify(meeraSearch.json ?? {})),
    'Admin customer list exposes tags but never password data',
  );

  const crmProfile = meeraId
    ? await call('GET', `/api/admin/crm/customers/${encodeURIComponent(meeraId)}`, { cookie })
    : { status: 0, json: null };
  const crmProfileData = crmProfile.json?.data?.profile;
  check(
    crmProfile.status === 200 &&
      crmProfileData?.reservations?.length === 1 &&
      crmProfileData.reservations[0]?.reference === customerBookingRef &&
      crmProfileData?.metrics?.pendingReservations === 1 &&
      crmProfileData?.metrics?.confirmedReservations === 0,
    'CRM profile history contains only the account booking, with derived counts',
  );
  check(
    crmProfileData?.reservations?.[0]?.attendance === 'unrecorded' &&
      crmProfileData?.dietaryPreferences === 'Vegetarian' &&
      crmProfileData?.foodAllergies === 'Tree nuts' &&
      crmProfileData?.reservations.every((item) => item.reference !== created.reference),
    'Profile exposes attendance as unrecorded and never auto-attaches the guest booking',
  );
  check(
    !crmProfileData?.reservations?.some((item) => item.reference === created.reference) &&
      !customerBookingItems.some((item) => item.reference === created.reference),
    'Guest reservation stays unlinked until an approved claim exists',
  );

  const adminUpdate = meeraId
    ? await call('PATCH', `/api/admin/crm/customers/${encodeURIComponent(meeraId)}`, {
        cookie,
        body: {
          adminNotes: 'Prefers a quiet corner and a birthday dessert.',
          preferredSeating: 'Corner booth',
          favouriteCuisine: 'Coastal Indian',
        },
      })
    : { status: 0, json: null };
  const adminUpdatedProfile = adminUpdate.json?.data?.profile;
  check(
    adminUpdate.status === 200 &&
      adminUpdatedProfile?.adminNotes === 'Prefers a quiet corner and a birthday dessert.' &&
      adminUpdatedProfile?.preferredSeating === 'Corner booth' &&
      adminUpdatedProfile?.tags?.length === 0,
    'Admin can store private notes and edit preferences',
  );

  const meeraAfterAdminUpdate = await call('GET', '/api/customer/me', {
    cookie: customerCookieHeader,
  });
  check(
    !('adminNotes' in (meeraAfterAdminUpdate.json?.data?.customer ?? {})) &&
      !('tags' in (meeraAfterAdminUpdate.json?.data?.customer ?? {})) &&
      meeraAfterAdminUpdate.json?.data?.customer?.preferredSeating === 'Corner booth',
    'Admin notes and tags remain hidden from the customer-facing API',
  );

  const invalidTags = meeraId
    ? await call('PATCH', `/api/admin/crm/customers/${encodeURIComponent(meeraId)}/tags`, {
        cookie,
        body: { tags: ['NotATag'] },
      })
    : { status: 0 };
  check(invalidTags.status === 422, 'Unknown CRM tag is rejected (422)');

  const vipTags = meeraId
    ? await call('PATCH', `/api/admin/crm/customers/${encodeURIComponent(meeraId)}/tags`, {
        cookie,
        body: { tags: ['VIP', 'Regular'] },
      })
    : { status: 0, json: null };
  check(
    vipTags.status === 200 &&
      vipTags.json?.data?.profile?.tags?.includes('VIP') &&
      vipTags.json?.data?.profile?.segments?.includes('vip'),
    'Manual VIP tag is saved and derived into the VIP segment',
  );

  const vipFilter = await call('GET', '/api/admin/crm/customers?tag=VIP', { cookie });
  const vipItems = vipFilter.json?.data?.items ?? [];
  check(
    vipFilter.status === 200 &&
      vipItems.some((item) => item.id === meeraId) &&
      vipItems.every((item) => item.tags.includes('VIP')),
    'Customers can be filtered by manual tag',
  );
  const returningFilter = await call('GET', '/api/admin/crm/customers?type=returning', {
    cookie,
  });
  const returningItems = returningFilter.json?.data?.items ?? [];
  check(
    returningFilter.status === 200 &&
      returningItems.some((item) => item.id === meeraId) &&
      returningItems.every((item) => item.metrics.nonRejectedReservations >= 1),
    'Returning-customer filter uses real non-declined bookings',
  );
  const newFilter = await call('GET', '/api/admin/crm/customers?type=new', { cookie });
  const newItems = newFilter.json?.data?.items ?? [];
  check(
    newFilter.status === 200 &&
      newItems.some((item) => item.email === secondEmail) &&
      newItems.every((item) => item.metrics.nonRejectedReservations === 0),
    'New-customer filter returns accounts without qualifying bookings',
  );
  const nameSort = await call('GET', '/api/admin/crm/customers?sort=name', { cookie });
  const sortedNames = (nameSort.json?.data?.items ?? []).map((item) => item.name);
  check(
    nameSort.status === 200 &&
      sortedNames.length >= 2 &&
      sortedNames.every(
        (name, index) => index === 0 || sortedNames[index - 1].localeCompare(name) <= 0,
      ),
    'Customer list supports sorting by name',
  );
  const latestSort = await call(
    'GET',
    '/api/admin/crm/customers?sort=latest_reservation&search=' + encodeURIComponent('smoke'),
    { cookie },
  );
  const latestItems = latestSort.json?.data?.items ?? [];
  check(
    latestSort.status === 200 &&
      latestItems.some((item) => item.id === meeraId) &&
      (!latestItems[0] || latestItems[0].metrics.latestReservationDate !== null),
    'Customer list supports sorting by latest reservation',
  );
  const registrationRange = await call(
    'GET',
    `/api/admin/crm/customers?registeredFrom=${today}&registeredTo=${today}&limit=1&page=1`,
    { cookie },
  );
  check(
    registrationRange.status === 200 &&
      registrationRange.json?.data?.items?.length === 1 &&
      registrationRange.json?.data?.total >= 2 &&
      registrationRange.json?.data?.pages >= 2 &&
      registrationRange.json?.data?.limit === 1,
    'Registration date filters and pagination return bounded pages',
  );
  const invalidRange = await call(
    'GET',
    `/api/admin/crm/customers?registeredFrom=${addDays(today, 1)}&registeredTo=${today}`,
    { cookie },
  );
  check(invalidRange.status === 422, 'Invalid registration date range is rejected (422)');
  const customersPageTwo = await call(
    'GET',
    `/api/admin/crm/customers?search=example.com&limit=1&page=2`,
    { cookie },
  );
  check(
    customersPageTwo.status === 200 &&
      customersPageTwo.json?.data?.page === 2 &&
      customersPageTwo.json?.data?.items?.length === 1,
    'Customer pagination returns the second page',
  );

  /* ------------------------------------------------------------------ */
  section('Attendance & reservation linkage');
  const bookingLookup = await call(
    'GET',
    `/api/admin/reservations?limit=50&search=${encodeURIComponent(customerBookingRef ?? '')}`,
    { cookie },
  );
  const bookingRecord = (bookingLookup.json?.data?.items ?? []).find(
    (item) => item.reference === customerBookingRef,
  );
  const bookingId = bookingRecord?.id;
  check(
    bookingLookup.status === 200 &&
      Boolean(bookingId) &&
      bookingRecord?.attendance === 'unrecorded' &&
      bookingRecord?.customer?.id === meeraId,
    'Admin reservation list shows the linked customer and unrecorded attendance',
  );

  const attendanceAnon = bookingId
    ? await call('PATCH', `/api/admin/reservations/${encodeURIComponent(bookingId)}/attendance`, {
        body: { attendance: 'visited' },
      })
    : { status: 0 };
  check(attendanceAnon.status === 401, 'Attendance updates require an admin session (401)');
  const attendanceCustomer = bookingId
    ? await call('PATCH', `/api/admin/reservations/${encodeURIComponent(bookingId)}/attendance`, {
        cookie: customerCookieHeader,
        body: { attendance: 'visited' },
      })
    : { status: 0 };
  check(attendanceCustomer.status === 401, 'Customer session cannot record attendance (401)');

  const invalidAttendance = bookingId
    ? await call('PATCH', `/api/admin/reservations/${encodeURIComponent(bookingId)}/attendance`, {
        cookie,
        body: { attendance: 'maybe' },
      })
    : { status: 0 };
  check(invalidAttendance.status === 422, 'Invalid attendance value is rejected (422)');

  const visited = bookingId
    ? await call('PATCH', `/api/admin/reservations/${encodeURIComponent(bookingId)}/attendance`, {
        cookie,
        body: { attendance: 'visited' },
      })
    : { status: 0, json: null };
  check(
    visited.status === 200 && visited.json?.data?.reservation?.attendance === 'visited',
    'Admin can mark a reservation as visited',
  );
  const profileAfterVisit = meeraId
    ? await call('GET', `/api/admin/crm/customers/${encodeURIComponent(meeraId)}`, { cookie })
    : { status: 0, json: null };
  check(
    profileAfterVisit.json?.data?.profile?.metrics?.visitedReservations === 1 &&
      profileAfterVisit.json?.data?.profile?.metrics?.lastVisitDate === targetDate,
    'Visited attendance feeds CRM metrics and last visit date',
  );

  const noShow = bookingId
    ? await call('PATCH', `/api/admin/reservations/${encodeURIComponent(bookingId)}/attendance`, {
        cookie,
        body: { attendance: 'no_show' },
      })
    : { status: 0 };
  const profileAfterNoShow = meeraId
    ? await call('GET', `/api/admin/crm/customers/${encodeURIComponent(meeraId)}`, { cookie })
    : { status: 0, json: null };
  check(
    noShow.status === 200 &&
      noShow.json?.data?.reservation?.attendance === 'no_show' &&
      profileAfterNoShow.json?.data?.profile?.metrics?.noShowReservations === 1 &&
      profileAfterNoShow.json?.data?.profile?.metrics?.visitedReservations === 0,
    'No-show attendance is tracked separately from confirmed bookings',
  );
  if (bookingId) {
    await call('PATCH', `/api/admin/reservations/${encodeURIComponent(bookingId)}/attendance`, {
      cookie,
      body: { attendance: 'unrecorded' },
    });
  }

  /* ------------------------------------------------------------------ */
  section('Secure guest reservation claim flow');
  const claimAnon = await call('POST', '/api/customer/claims', {
    body: { reference: created.reference, phone: '+91 98200 12345' },
  });
  check(claimAnon.status === 401, 'Claim submission requires a customer session (401)');

  const claimBadPhone = await call('POST', '/api/customer/claims', {
    cookie: customerCookieHeader,
    body: { reference: created.reference, phone: '+91 98200 99999' },
  });
  check(
    claimBadPhone.status === 404 && claimBadPhone.json?.code === 'reservation_not_found',
    'Claim with a mismatched phone is rejected (404 reservation_not_found)',
  );

  const claimCreate = await call('POST', '/api/customer/claims', {
    cookie: customerCookieHeader,
    body: { reference: created.reference.toLowerCase(), phone: '+91 98200 12345' },
  });
  const claim = claimCreate.json?.data?.claim;
  check(
    claimCreate.status === 201 &&
      claim?.status === 'pending' &&
      claim?.reference === created.reference &&
      claim?.reservation?.reference === created.reference,
    'Eligible guest booking claim is created as pending (201)',
  );
  const customerClaims = await call('GET', '/api/customer/claims', {
    cookie: customerCookieHeader,
  });
  check(
    customerClaims.status === 200 &&
      (customerClaims.json?.data?.claims ?? []).some((item) => item.id === claim?.id),
    'Customer can view their own claim requests',
  );
  const duplicateClaim = await call('POST', '/api/customer/claims', {
    cookie: customerCookieHeader,
    body: { reference: created.reference, phone: '+91 98200 12345' },
  });
  check(
    duplicateClaim.status === 409 && duplicateClaim.json?.code === 'duplicate_claim',
    'Duplicate pending claim is prevented (409 duplicate_claim)',
  );
  const bookingsBeforeApproval = await call('GET', '/api/customer/reservations', {
    cookie: customerCookieHeader,
  });
  check(
    !(bookingsBeforeApproval.json?.data?.reservations ?? []).some(
      (item) => item.reference === created.reference,
    ),
    'Pending claim does not link the reservation before admin approval',
  );

  const adminClaims = await call('GET', '/api/admin/crm/claims', { cookie });
  check(
    adminClaims.status === 200 &&
      (adminClaims.json?.data?.claims ?? []).some((item) => item.id === claim?.id),
    'Pending claims are listed for admin review',
  );
  const invalidClaimDecision = claim?.id
    ? await call('PATCH', `/api/admin/crm/claims/${encodeURIComponent(claim.id)}`, {
        cookie,
        body: { decision: 'maybe' },
      })
    : { status: 0 };
  check(invalidClaimDecision.status === 422, 'Invalid claim decision is rejected (422)');

  const approveClaim = claim?.id
    ? await call('PATCH', `/api/admin/crm/claims/${encodeURIComponent(claim.id)}`, {
        cookie,
        body: { decision: 'approve' },
      })
    : { status: 0, json: null };
  check(
    approveClaim.status === 200 &&
      approveClaim.json?.data?.claim?.status === 'approved' &&
      approveClaim.json?.data?.reservation?.customerId === meeraId,
    'Admin approval links the verified reservation to the customer',
  );
  const profileAfterClaim = meeraId
    ? await call('GET', `/api/admin/crm/customers/${encodeURIComponent(meeraId)}`, { cookie })
    : { status: 0, json: null };
  check(
    profileAfterClaim.json?.data?.profile?.reservations?.some(
      (item) => item.reference === created.reference,
    ) &&
      profileAfterClaim.json?.data?.profile?.metrics?.totalReservations === 2 &&
      profileAfterClaim.json?.data?.profile?.metrics?.nonRejectedReservations === 2,
    'Approved claim appears in the CRM profile with real updated metrics',
  );
  const bookingsAfterApproval = await call('GET', '/api/customer/reservations', {
    cookie: customerCookieHeader,
  });
  check(
    (bookingsAfterApproval.json?.data?.reservations ?? []).some(
      (item) => item.reference === created.reference,
    ),
    'Approved claim appears in the customer’s own reservation list',
  );
  const approveAgain = claim?.id
    ? await call('PATCH', `/api/admin/crm/claims/${encodeURIComponent(claim.id)}`, {
        cookie,
        body: { decision: 'approve' },
      })
    : { status: 0 };
  check(
    approveAgain.status === 409 && approveAgain.json?.code === 'claim_already_reviewed',
    'Already-reviewed claim cannot be approved twice (409)',
  );
  const claimLinkedAgain = await call('POST', '/api/customer/claims', {
    cookie: customerCookieHeader,
    body: { reference: created.reference, phone: '+91 98200 12345' },
  });
  check(
    claimLinkedAgain.status === 409 && claimLinkedAgain.json?.code === 'already_linked',
    'Already-linked reservation cannot be claimed again (409 already_linked)',
  );

  const claimGuestEmail = `smoke.claim.${stamp}@example.com`;
  const claimGuestPhone = '+91 98200 77777';
  const claimGuestCreate = await call('POST', '/api/reservations', {
    body: {
      name: 'Claim Rejection Guest',
      email: claimGuestEmail,
      phone: claimGuestPhone,
      date: targetDate,
      time: chosen.time,
      guests: 2,
      specialRequests: 'Claim rejection smoke check',
    },
  });
  const claimGuestRef = claimGuestCreate.json?.data?.reservation?.reference;
  check(
    claimGuestCreate.status === 201 && Boolean(claimGuestRef),
    'Second guest reservation is created for claim rejection coverage',
  );
  let claimGuestAdminId = null;
  if (claimGuestRef) {
    const claimGuestSearch = await call(
      'GET',
      `/api/admin/reservations?limit=50&search=${encodeURIComponent(claimGuestRef)}`,
      { cookie },
    );
    claimGuestAdminId =
      (claimGuestSearch.json?.data?.items ?? []).find(
        (item) => item.reference === claimGuestRef,
      )?.id ?? null;
  }
  const claimGuestClaim = claimGuestRef
    ? await call('POST', '/api/customer/claims', {
        cookie: customerCookieHeader,
        body: { reference: claimGuestRef, phone: claimGuestPhone },
      })
    : { status: 0, json: null };
  const claimGuestClaimId = claimGuestClaim.json?.data?.claim?.id;
  const rejectClaim = claimGuestClaimId
    ? await call('PATCH', `/api/admin/crm/claims/${encodeURIComponent(claimGuestClaimId)}`, {
        cookie,
        body: { decision: 'reject' },
      })
    : { status: 0, json: null };
  check(
    claimGuestClaim.status === 201 &&
      rejectClaim.status === 200 &&
      rejectClaim.json?.data?.claim?.status === 'rejected',
    'Admin can reject an ineligible or unverified claim',
  );
  const profileAfterReject = meeraId
    ? await call('GET', `/api/admin/crm/customers/${encodeURIComponent(meeraId)}`, { cookie })
    : { status: 0, json: null };
  check(
    !(profileAfterReject.json?.data?.profile?.reservations ?? []).some(
      (item) => item.reference === claimGuestRef,
    ) &&
      (profileAfterReject.json?.data?.profile?.claims ?? []).some(
        (item) => item.id === claimGuestClaimId && item.status === 'rejected',
      ),
    'Rejected claim does not link the reservation and is recorded on the profile',
  );
  if (claimGuestAdminId) {
    await call('PATCH', `/api/admin/reservations/${encodeURIComponent(claimGuestAdminId)}/status`, {
      cookie,
      body: { status: 'rejected' },
    });
  }
  const claimRejectedBooking = claimGuestRef
    ? await call('POST', '/api/customer/claims', {
        cookie: `${CUSTOMER_COOKIE_NAME}=${secondCookie}`,
        body: { reference: claimGuestRef, phone: claimGuestPhone },
      })
    : { status: 0, json: null };
  check(
    claimRejectedBooking.status === 409 &&
      claimRejectedBooking.json?.code === 'not_eligible',
    'Declined reservation is not eligible to be claimed (409 not_eligible)',
  );

  /* ------------------------------------------------------------------ */
  section('Consent withdrawal & account erasure');
  const withdrawConsent = await call('PATCH', '/api/customer/me', {
    cookie: customerCookieHeader,
    body: { personalizationConsent: false },
  });
  const withdrawn = withdrawConsent.json?.data?.customer;
  check(
    withdrawConsent.status === 200 &&
      withdrawn?.personalizationConsent === false &&
      withdrawn?.personalizationConsentAt === null &&
      withdrawn?.profilePhoto === null &&
      withdrawn?.dateOfBirth === null &&
      withdrawn?.anniversary === null &&
      withdrawn?.dietaryPreferences === '' &&
      withdrawn?.foodAllergies === '' &&
      withdrawn?.favouriteCuisine === '' &&
      withdrawn?.preferredSeating === '',
    'Withdrawing consent clears all voluntary profile fields',
  );
  const profileAfterWithdrawal = meeraId
    ? await call('GET', `/api/admin/crm/customers/${encodeURIComponent(meeraId)}`, { cookie })
    : { status: 0, json: null };
  check(
    profileAfterWithdrawal.json?.data?.profile?.tags?.includes('VIP') === true &&
      profileAfterWithdrawal.json?.data?.profile?.preferredSeating === '' &&
      profileAfterWithdrawal.json?.data?.profile?.adminNotes ===
        'Prefers a quiet corner and a birthday dessert.',
    'Consent withdrawal clears preferences while internal notes and tags survive',
  );

  const secondCustomers = await call(
    'GET',
    `/api/admin/crm/customers?search=${encodeURIComponent(secondEmail)}`,
    { cookie },
  );
  const secondCustomerId = (secondCustomers.json?.data?.items ?? [])[0]?.id;
  check(Boolean(secondCustomerId), 'Second customer is available for erasure tests');
  const eraseBadMode = secondCustomerId
    ? await call('POST', `/api/admin/crm/customers/${encodeURIComponent(secondCustomerId)}/erase`, {
        cookie,
        body: { mode: 'forget' },
      })
    : { status: 0 };
  check(eraseBadMode.status === 422, 'Invalid erasure mode is rejected (422)');
  const eraseAnon = secondCustomerId
    ? await call('POST', `/api/admin/crm/customers/${encodeURIComponent(secondCustomerId)}/erase`, {
        cookie,
        body: { mode: 'anonymize' },
      })
    : { status: 0, json: null };
  check(
    eraseAnon.status === 200 &&
      eraseAnon.json?.data?.result?.mode === 'anonymize' &&
      eraseAnon.json?.data?.result?.customerId === secondCustomerId,
    'Admin can anonymize a customer account',
  );
  const anonLogin = await call('POST', '/api/customer/login', {
    body: { email: secondEmail, password: customerPassword },
  });
  check(anonLogin.status === 401, 'Anonymized customer can no longer sign in (401)');
  const anonSession = await call('GET', '/api/customer/me', {
    cookie: `${CUSTOMER_COOKIE_NAME}=${secondCookie}`,
  });
  check(anonSession.status === 401, 'Existing session is invalidated after anonymization (401)');
  const anonDirectory = await call(
    'GET',
    `/api/admin/crm/customers?search=${encodeURIComponent(secondEmail)}`,
    { cookie },
  );
  check(
    anonDirectory.status === 200 && (anonDirectory.json?.data?.items ?? []).length === 0,
    'Anonymized placeholder is excluded from the active CRM directory',
  );

  const deleteEmail = `smoke.delete.${stamp}@example.com`;
  const deleteRegister = await call('POST', '/api/customer/register', {
    body: {
      name: 'Delete Test Guest',
      email: deleteEmail,
      phone: '+91 98200 88888',
      password: customerPassword,
    },
  });
  const deleteCookie = cookieFrom(deleteRegister.setCookies, CUSTOMER_COOKIE_NAME);
  const deleteDirectory = await call(
    'GET',
    `/api/admin/crm/customers?search=${encodeURIComponent(deleteEmail)}`,
    { cookie },
  );
  const deleteCustomerId = (deleteDirectory.json?.data?.items ?? [])[0]?.id;
  const eraseDelete = deleteCustomerId
    ? await call('POST', `/api/admin/crm/customers/${encodeURIComponent(deleteCustomerId)}/erase`, {
        cookie,
        body: { mode: 'delete' },
      })
    : { status: 0, json: null };
  check(
    deleteRegister.status === 201 &&
      eraseDelete.status === 200 &&
      eraseDelete.json?.data?.result?.mode === 'delete',
    'Admin can permanently delete a customer account',
  );
  const deletedProfile = deleteCustomerId
    ? await call('GET', `/api/admin/crm/customers/${encodeURIComponent(deleteCustomerId)}`, { cookie })
    : { status: 0 };
  check(deletedProfile.status === 404, 'Deleted customer profile returns 404');
  const deletedSession = deleteCookie
    ? await call('GET', '/api/customer/me', {
        cookie: `${CUSTOMER_COOKIE_NAME}=${deleteCookie}`,
      })
    : { status: 0 };
  check(deletedSession.status === 401, 'Existing session is invalidated after deletion (401)');

  // Release the customer-created booking so later capacity checks are unaffected.
  const customerAdminList = await call(
    'GET',
    `/api/admin/reservations?limit=50&search=${encodeURIComponent(customerBookingRef ?? '')}`,
    { cookie },
  );
  const customerAdminBooking = (customerAdminList.json?.data?.items ?? []).find(
    (item) => item.reference === customerBookingRef,
  );
  if (customerAdminBooking?.id) {
    await call('PATCH', `/api/admin/reservations/${encodeURIComponent(customerAdminBooking.id)}/status`, {
      cookie,
      body: { status: 'rejected' },
    });
  }

  const customerLogout = await call('POST', '/api/customer/logout', {
    cookie: customerCookieHeader,
  });
  const clearedCustomerCookie =
    customerLogout.setCookies.find((header) => header.startsWith(`${CUSTOMER_COOKIE_NAME}=`)) ?? '';
  check(
    customerLogout.status === 200 &&
      /Expires=Thu, 01 Jan 1970|Max-Age=0/i.test(clearedCustomerCookie),
    'Customer logout clears the customer session cookie',
  );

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
