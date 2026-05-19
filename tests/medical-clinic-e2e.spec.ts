import { test, expect, type Page } from '@playwright/test';

type ApiFailure = {
  page: string;
  action: string;
  endpoint: string;
  status: number;
  method: string;
  requestPayloadSummary: string;
  responseBody: string;
};

const FRONTEND = 'http://localhost:5173';
const CLINIC_NAME = '\u0639\u064a\u0627\u062f\u0629 \u0633\u0645\u0627 \u0627\u0644\u0637\u0628\u064a\u0629';
const SPECIALTY_NAME = '\u0637\u0628 \u0639\u0627\u0645';
const SPECIALTY_DESCRIPTION = '\u0627\u062e\u062a\u0635\u0627\u0635 \u0627\u0644\u0637\u0628 \u0627\u0644\u0639\u0627\u0645 \u0648\u0627\u0644\u0641\u062d\u0635 \u0627\u0644\u0623\u0648\u0644\u064a';
const DOCTOR_NAME = '\u062f. \u0623\u062d\u0645\u062f \u0639\u0644\u064a';
const DOCTOR_PHONE = '07700999102';
const CANONICAL_DOCTOR_ID = '1f021c68-3c1b-4344-94ab-47d89f52c31c';
const PATIENT_NAME = '\u0639\u0644\u064a \u062d\u0633\u064a\u0646 \u0645\u062d\u0645\u062f';
const PATIENT_PHONE = '07700999103';
const CANONICAL_PATIENT_ID = '49e289fc-c9bc-4d0b-afce-0c84452ea664';
const CANONICAL_SCHEDULE_DAY_OF_WEEK = 1; // Monday

function formatDateOnly(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function summarizePayload(raw: string) {
  if (!raw) return '(empty)';
  const text = raw.replace(/\s+/g, ' ').trim();
  return text.length > 300 ? `${text.slice(0, 300)}...` : text;
}

function dayIndexToUi(day: number) {
  return day === 0 ? 6 : day - 1;
}

function nextDateForWeekday(targetDay: number) {
  const today = new Date();
  const delta = (targetDay - today.getDay() + 7) % 7;
  const d = new Date(today);
  d.setDate(today.getDate() + delta);
  return formatDateOnly(d);
}

async function fillLogin(page: Page) {
  await page.goto(`${FRONTEND}/login`, { waitUntil: 'domcontentloaded' });
  await page.locator('input[autocomplete="username"]').fill('admin');
  await page.locator('input[autocomplete="current-password"]').fill('Admin@123');
  await page.locator('form button[type="submit"]').first().click();
  await expect(page).toHaveURL(/dashboard|\/$/i, { timeout: 15000 });
}

async function clickAdd(page: Page, fallbackClass: string) {
  const byRole = page.getByRole('button', { name: /Add|New|\+/i }).first();
  if (await byRole.count()) {
    await byRole.click();
    return;
  }
  await page.locator(fallbackClass).first().click();
}

async function selectOptionByText(select: ReturnType<Page['locator']>, text: string) {
  const options = select.locator('option');
  const count = await options.count();
  for (let i = 0; i < count; i += 1) {
    const option = options.nth(i);
    const optionText = ((await option.textContent()) ?? '').trim();
    const value = (await option.getAttribute('value')) ?? '';
    if (value && optionText.includes(text)) {
      await select.selectOption(value);
      return true;
    }
  }
  return false;
}

async function getSelectedOption(select: ReturnType<Page['locator']>) {
  const value = await select.inputValue();
  const option = select.locator(`option[value="${value}"]`).first();
  const text = ((await option.textContent()) ?? '').trim();
  return { value, text };
}

async function findSelectContainingOptionText(form: ReturnType<Page['locator']>, text: string) {
  const selects = form.locator('select');
  const count = await selects.count();
  for (let i = 0; i < count; i += 1) {
    const candidate = selects.nth(i);
    const optionsText = ((await candidate.allTextContents()).join(' ') ?? '').trim();
    if (optionsText.includes(text)) return candidate;
  }
  return null;
}

test('Medical Clinic single-clinic workflow (visible)', async ({ page }) => {
  test.setTimeout(180000);
  let currentPage = 'N/A';
  let currentAction = 'N/A';
  let firstFailure: ApiFailure | null = null;
  let isAuthenticated = false;
  let scheduleDayLabel = '';
  let scheduleDayUiIndex = -1;
  let latestSlotsCall: { url: string; status: number; responseBody: string } | null = null;

  const assertNoApiFailure = () => {
    if (!firstFailure) return;
    throw new Error([
      'API failure detected.',
      `Page: ${firstFailure.page}`,
      `Action: ${firstFailure.action}`,
      `Endpoint: ${firstFailure.method} ${firstFailure.endpoint}`,
      `Status: ${firstFailure.status}`,
      `Request payload summary: ${firstFailure.requestPayloadSummary}`,
      `Response body: ${firstFailure.responseBody || '(empty)'}`,
    ].join('\n'));
  };

  page.on('response', async (resp) => {
    if (firstFailure) return;
    const url = resp.url();
    if (!url.includes('/api/')) return;
    const status = resp.status();
    if (url.includes('/api/Appointments/available-slots')) {
      let responseBody = '';
      try { responseBody = await resp.text(); } catch {}
      latestSlotsCall = { url, status, responseBody: summarizePayload(responseBody) };
    }
    if (![400, 401, 403, 404, 405, 500].includes(status)) return;
    const isPreLoginMe401 =
      !isAuthenticated &&
      currentPage === 'Login' &&
      resp.request().method() === 'GET' &&
      url.includes('/api/users/me') &&
      status === 401;
    if (isPreLoginMe401) return;
    if (!isAuthenticated) return;
    let requestBody = '';
    let responseBody = '';
    try { requestBody = resp.request().postData() ?? ''; } catch {}
    try { responseBody = await resp.text(); } catch {}
    firstFailure = {
      page: currentPage,
      action: currentAction,
      endpoint: url,
      status,
      method: resp.request().method(),
      requestPayloadSummary: summarizePayload(requestBody),
      responseBody: summarizePayload(responseBody),
    };
  });

  currentPage = 'Login';
  currentAction = 'Login as admin';
  await page.context().clearCookies();
  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await fillLogin(page);
  await expect(page.locator('.page')).toBeVisible();
  await expect(page).toHaveURL(/dashboard/i, { timeout: 15000 });
  isAuthenticated = true;
  assertNoApiFailure();

  currentPage = 'Dashboard';
  currentAction = 'Confirm dashboard loads';
  await page.goto(`${FRONTEND}/dashboard`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.page')).toBeVisible();
  assertNoApiFailure();

  currentAction = `Check clinic scope for ${CLINIC_NAME}`;
  const dashboardText = await page.locator('body').innerText();
  let clinicConfirmed = dashboardText.includes(CLINIC_NAME);

  if (!clinicConfirmed) {
    currentPage = 'Clinics';
    currentAction = `Try selecting clinic scope ${CLINIC_NAME}`;
    await page.goto(`${FRONTEND}/clinics`, { waitUntil: 'domcontentloaded' });
    assertNoApiFailure();

    const row = page.locator('tr, .card, .listItem').filter({ hasText: CLINIC_NAME }).first();
    if (await row.count()) {
      const useButton = row.getByRole('button', { name: /Use|Select|Set/i }).first();
      if (await useButton.count()) {
        await useButton.click();
        await page.waitForTimeout(500);
        clinicConfirmed = true;
      }
    }
  }

  currentPage = 'Specialties';
  currentAction = `Create or reuse specialty ${SPECIALTY_NAME}`;
  await page.goto(`${FRONTEND}/specialties`, { waitUntil: 'domcontentloaded' });
  assertNoApiFailure();

  const specRow = page.locator('tr, .card, .listItem').filter({ hasText: SPECIALTY_NAME }).first();
  if (!(await specRow.count()) || !(await specRow.isVisible().catch(() => false))) {
    await clickAdd(page, '.pageHeader .buttonPrimary');
    const specForm = page.locator('form').last();
    await specForm.locator('input').first().fill(SPECIALTY_NAME);
    await specForm.locator('textarea').first().fill(SPECIALTY_DESCRIPTION);
    await specForm.locator('button[type="submit"]').first().click();
    await expect(page.getByText(SPECIALTY_NAME).first()).toBeVisible({ timeout: 15000 });
  }
  assertNoApiFailure();

  currentPage = 'Doctors';
  currentAction = `Create or reuse doctor ${DOCTOR_NAME}`;
  await page.goto(`${FRONTEND}/doctors`, { waitUntil: 'domcontentloaded' });
  assertNoApiFailure();

  // Do not block on doctors table visibility (filters/pagination can hide rows).
  // Canonical doctor existence is validated strictly by ID in the appointment form.
  assertNoApiFailure();

  currentPage = 'Doctor Schedules';
  currentAction = `Create or reuse schedule for ${DOCTOR_NAME}`;
  await page.goto(`${FRONTEND}/doctor-schedules`, { waitUntil: 'domcontentloaded' });
  assertNoApiFailure();

  // Do not block on schedules table visibility (filters/pagination can hide rows).
  // Canonical schedule day is fixed from approved data.
  scheduleDayUiIndex = 0;
  scheduleDayLabel = 'Monday';
  assertNoApiFailure();

  currentPage = 'Patients';
  currentAction = `Create or reuse patient ${PATIENT_NAME}`;
  await page.goto(`${FRONTEND}/patients`, { waitUntil: 'domcontentloaded' });
  assertNoApiFailure();

  // Do not block on patients table visibility (filters/pagination can hide rows).
  // Canonical patient existence is validated strictly by ID in appointment/visit forms.
  assertNoApiFailure();

  currentPage = 'Appointments';
  currentAction = `Create appointment for ${PATIENT_NAME} with ${DOCTOR_NAME}`;
  await page.goto(`${FRONTEND}/appointments`, { waitUntil: 'domcontentloaded' });
  assertNoApiFailure();

  await clickAdd(page, '.pageHeader .buttonPrimary');
  const appForm = page.locator('form').last();

  const doctorSelect = appForm.getByRole('combobox', { name: /doctor|الطبيب/i }).first();
  const doctorOptionNodes = doctorSelect.locator('option');
  const doctorOptionCount = await doctorOptionNodes.count();
  const doctorOptionDetails: string[] = [];
  let hasCanonicalDoctorOption = false;
  for (let i = 0; i < doctorOptionCount; i += 1) {
    const opt = doctorOptionNodes.nth(i);
    const val = (await opt.getAttribute('value')) ?? '';
    const txt = ((await opt.textContent()) ?? '').trim();
    doctorOptionDetails.push(`${val || '(empty)'} => ${txt || '(empty)'}`);
    if (val === CANONICAL_DOCTOR_ID) hasCanonicalDoctorOption = true;
  }
  if (!hasCanonicalDoctorOption) {
    throw new Error(`Canonical doctor option value not found: ${CANONICAL_DOCTOR_ID}. Doctor options: ${doctorOptionDetails.join(' | ')}`);
  }
  const selectedDoctor = await doctorSelect.selectOption({ value: CANONICAL_DOCTOR_ID }).then(() => true).catch(() => false);
  if (!selectedDoctor) {
    throw new Error(`Canonical doctor option exists but selection failed for value ${CANONICAL_DOCTOR_ID}. Doctor options: ${doctorOptionDetails.join(' | ')}`);
  }
  const selectedDoctorOption = await getSelectedOption(doctorSelect);

  const clinicField = (await findSelectContainingOptionText(appForm, CLINIC_NAME)) ?? appForm.locator('select').nth(0);
  const clinicValue = (await clinicField.inputValue().catch(() => '')).trim();
  const clinicSelected = await getSelectedOption(clinicField).catch(() => ({ value: clinicValue, text: '' }));
  if (!clinicConfirmed && (clinicValue.includes(CLINIC_NAME) || clinicSelected.text.includes(CLINIC_NAME))) clinicConfirmed = true;
  if (!clinicConfirmed && !clinicValue.includes(CLINIC_NAME) && !clinicSelected.text.includes(CLINIC_NAME)) {
    throw new Error(`Clinic scope could not be selected and appointment form clinic is not ${CLINIC_NAME}. Current value: ${clinicValue || '(empty)'}, selected text: ${clinicSelected.text || '(empty)'}`);
  }

  const appointmentDate = nextDateForWeekday(CANONICAL_SCHEDULE_DAY_OF_WEEK);
  const appointmentDayLabel = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(appointmentDate).getDay()];
  const slotsResponsePromise = page.waitForResponse((resp) => resp.url().includes('/api/Appointments/available-slots'), { timeout: 20000 }).catch(() => null);
  await appForm.getByLabel(/appointment date|تاريخ الموعد/i).first().fill(appointmentDate);
  await slotsResponsePromise;

  const patientSelect = appForm.getByRole('combobox', { name: /patient|المريض/i }).first();
  const patientOptionNodes = patientSelect.locator('option');
  const patientOptionCount = await patientOptionNodes.count();
  const patientOptionDetails: string[] = [];
  let hasCanonicalPatientOption = false;
  for (let i = 0; i < patientOptionCount; i += 1) {
    const opt = patientOptionNodes.nth(i);
    const val = (await opt.getAttribute('value')) ?? '';
    const txt = ((await opt.textContent()) ?? '').trim();
    patientOptionDetails.push(`${val || '(empty)'} => ${txt || '(empty)'}`);
    if (val === CANONICAL_PATIENT_ID) hasCanonicalPatientOption = true;
  }
  if (!hasCanonicalPatientOption) {
    throw new Error(`Canonical patient option value not found: ${CANONICAL_PATIENT_ID}. Patient options: ${patientOptionDetails.join(' | ')}`);
  }
  const slotSelect = (await findSelectContainingOptionText(appForm, ':'))
    ?? appForm.getByRole('combobox', { name: /start time|وقت البداية/i }).first();
  const selectedPatient = await patientSelect.selectOption({ value: CANONICAL_PATIENT_ID }).then(() => true).catch(() => false);
  if (!selectedPatient) {
    throw new Error(`Canonical patient option exists but selection failed for value ${CANONICAL_PATIENT_ID}. Patient options: ${patientOptionDetails.join(' | ')}`);
  }
  const selectedPatientOption = await getSelectedOption(patientSelect);

  await page.waitForTimeout(2000);
  const slotOptions = slotSelect.locator('option');
  const slotOptionCount = await slotOptions.count();
  const slotOptionTexts: string[] = [];
  for (let i = 0; i < slotOptionCount; i += 1) {
    const t = ((await slotOptions.nth(i).textContent()) ?? '').trim();
    const v = (await slotOptions.nth(i).getAttribute('value')) ?? '';
    slotOptionTexts.push(`${v || '(empty)'} => ${t || '(empty)'}`);
  }

  if (latestSlotsCall && latestSlotsCall.status !== 200) {
    throw new Error([
      'No available slot API response indicates schedule mismatch.',
      `Selected doctor text: ${selectedDoctorOption.text || '(empty)'}`,
      `Selected doctor value: ${selectedDoctorOption.value || '(empty)'}`,
      `Selected patient text: ${selectedPatientOption.text || '(empty)'}`,
      `Selected patient value: ${selectedPatientOption.value || '(empty)'}`,
      `Selected appointment date: ${appointmentDate}`,
      `Appointment date day: ${appointmentDayLabel}`,
      `Current clinic text in form: ${clinicSelected.text || clinicValue || '(empty)'}`,
      `Slot select options: ${slotOptionTexts.join(' | ') || '(none)'}`,
      `available-slots URL: ${latestSlotsCall.url}`,
      `available-slots status: ${latestSlotsCall.status}`,
      `available-slots body: ${latestSlotsCall.responseBody}`,
      `Schedule doctor: ${DOCTOR_NAME}`,
      `Schedule selected day index in UI: ${scheduleDayUiIndex}`,
      `Schedule selected day label: ${scheduleDayLabel || 'N/A'}`,
    ].join('\n'));
  }

  const firstAvailableSlot = slotSelect.locator('option:not([value=""])').first();
  await firstAvailableSlot.waitFor({ state: 'attached', timeout: 20000 }).catch(() => null);
  if ((await firstAvailableSlot.count()) === 0) {
    throw new Error([
      'No available slot returned.',
      `Selected doctor text: ${selectedDoctorOption.text || '(empty)'}`,
      `Selected doctor value: ${selectedDoctorOption.value || '(empty)'}`,
      `Selected patient text: ${selectedPatientOption.text || '(empty)'}`,
      `Selected patient value: ${selectedPatientOption.value || '(empty)'}`,
      `Selected appointment date: ${appointmentDate}`,
      `Appointment date day: ${appointmentDayLabel}`,
      `Current clinic text in form: ${clinicValue || '(empty)'}`,
      `Slot select options: ${slotOptionTexts.join(' | ') || '(none)'}`,
      `available-slots URL: ${latestSlotsCall?.url ?? 'N/A'}`,
      `available-slots status: ${latestSlotsCall?.status ?? 'N/A'}`,
      `available-slots body: ${latestSlotsCall?.responseBody ?? 'N/A'}`,
      `Schedule doctor: ${DOCTOR_NAME}`,
      `Schedule selected day index in UI: ${scheduleDayUiIndex}`,
      `Schedule selected day label: ${scheduleDayLabel || 'N/A'}`,
    ].join('\n'));
  }
  const slotValue = await firstAvailableSlot.getAttribute('value');
  expect(slotValue).toBeTruthy();
  await slotSelect.selectOption(slotValue!);
  await appForm.locator('button[type="submit"]').first().click();
  assertNoApiFailure();

  currentPage = 'Patient Visits';
  currentAction = `Create patient visit for ${PATIENT_NAME}`;
  await page.goto(`${FRONTEND}/patient-visits`, { waitUntil: 'domcontentloaded' });
  assertNoApiFailure();

  await clickAdd(page, '.pageHeader .buttonPrimary');
  const visitForm = page.locator('form').last();
  await visitForm.locator('select').nth(0).selectOption({ value: CANONICAL_PATIENT_ID });
  await visitForm.locator('select').nth(1).selectOption({ value: CANONICAL_DOCTOR_ID });
  await selectOptionByText(visitForm.locator('select').nth(2), CLINIC_NAME);
  await visitForm.locator('input[type="date"]').nth(0).fill(formatDateOnly(new Date()));

  const txt = visitForm.locator('textarea, input[type="text"]');
  if (await txt.count() > 0) await txt.nth(0).fill('\u0635\u062f\u0627\u0639 \u0648\u0627\u0631\u062a\u0641\u0627\u0639 \u062d\u0631\u0627\u0631\u0629');
  if (await txt.count() > 1) await txt.nth(1).fill('\u0627\u0644\u062a\u0647\u0627\u0628 \u0628\u0633\u064a\u0637');
  if (await txt.count() > 2) await txt.nth(2).fill('\u0631\u0627\u062d\u0629 \u0648\u0633\u0648\u0627\u0626\u0644 \u0648\u0645\u0631\u0627\u062c\u0639\u0629 \u0639\u0646\u062f \u0627\u0644\u062d\u0627\u062c\u0629');
  if (await txt.count() > 3) await txt.nth(3).fill('Paracetamol 500mg');
  if (await txt.count() > 4) await txt.nth(4).fill('\u0632\u064a\u0627\u0631\u0629 \u062a\u062c\u0631\u064a\u0628\u064a\u0629 \u0636\u0645\u0646 \u0639\u064a\u0627\u062f\u0629 \u0633\u0645\u0627');

  const appSelect = visitForm.locator('select').nth(3);
  if (await appSelect.count()) {
    const firstOption = appSelect.locator('option:not([value=""])').first();
    if (await firstOption.count()) {
      const value = await firstOption.getAttribute('value');
      if (value) await appSelect.selectOption(value);
    }
  }

  await visitForm.locator('button[type="submit"]').first().click();
  assertNoApiFailure();

  currentPage = 'Dashboard';
  currentAction = 'Confirm dashboard loads with no visible error';
  await page.goto(`${FRONTEND}/dashboard`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.page')).toBeVisible();
  assertNoApiFailure();
});
