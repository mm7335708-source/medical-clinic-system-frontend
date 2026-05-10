# MedicalClinicSystem Backend API (ملخّص سريع)

## Base URL

- عند تشغيل الـAPI عبر Visual Studio:
  - HTTP: `http://localhost:5057`
  - HTTPS: `https://localhost:7192`
- عند تشغيل الـAPI عبر `docker-compose` يكون المنفذ: `http://localhost:8080`
- Swagger (في بيئة Development): `/swagger` على نفس الـBase URL

## Authentication (JWT Bearer)

- الإرسال يكون بهيدر: `Authorization: Bearer <accessToken>`
- تسجيل الدخول يرجع:
  - `ApiResponseDto<LoginResponseDto>`

### LoginRequestDto

- `UserNameOrEmail: string`
- `Password: string`

### LoginResponseDto

- `AccessToken: string`
- `ExpiresAt: string (DateTime)`
- `RefreshToken: string`
- `RefreshTokenExpiresAt: string (DateTime)`
- `UserId: string (Guid)`
- `FullName: string`
- `UserName: string`
- `RoleName: string`

### Roles (AppRoles)

- `Admin`
- `Receptionist`
- `Doctor`

## Common DTOs

### ApiResponseDto<T>

- `Success: boolean`
- `Message: string`
- `Data: T | null`

> مستخدم حالياً بشكل واضح في: `Auth` و `Dashboard`.

### PaginationRequestDto

- `PageNumber: number` (افتراضي 1)
- `PageSize: number` (افتراضي 10)

### PagedResultDto<T>

- `Items: T[]`
- `TotalCount: number`
- `PageNumber: number`
- `PageSize: number`
- `TotalPages: number`

## Enums

### AppointmentStatus

- `Pending = 1`
- `Confirmed = 2`
- `Cancelled = 3`
- `Completed = 4`

## Endpoints

> ملاحظة: كثير من الـendpoints مقيّدة بـ `[Authorize(Roles=...)]`، وبعضها يقيّد الطبيب على بياناته فقط (بالاعتماد على claim `DoctorId` داخل التوكن).

### Health

- `GET /health` (AllowAnonymous)

### Auth (`/api/auth`)

- `POST /api/auth/login` (AllowAnonymous, rate limit: `login`)
  - Body: `LoginRequestDto`
  - Response: `ApiResponseDto<LoginResponseDto>`
- `POST /api/auth/refresh` (AllowAnonymous)
  - Body: `RefreshTokenRequestDto { RefreshToken }`
  - Response: `ApiResponseDto<LoginResponseDto>`
- `POST /api/auth/logout` (AllowAnonymous)
  - Body: `LogoutRequestDto { RefreshToken }`
  - Response: `204 No Content`

### Users (`/api/users`) (Admin غالباً)

- `POST /api/users` (Admin)
- `PUT /api/users/{id:guid}` (Admin)
- `PUT /api/users/{id:guid}/status` (Admin)
- `PUT /api/users/{id:guid}/reset-password` (Admin) -> `204`
- `POST /api/users/{id:guid}/revoke-sessions` (Admin) -> `204`
- `GET /api/users/me` (AllStaff)
- `PUT /api/users/me/change-password` (AllStaff) -> `204`
- `GET /api/users` (Admin)
- `GET /api/users/paged` (Admin, Query: `PaginationRequestDto`)
- `GET /api/users/{id:guid}` (Admin)
- `DELETE /api/users/{id:guid}` (Admin) -> `204`

### Roles (`/api/roles`) (Admin)

- `GET /api/roles` (Admin)
- `GET /api/roles/{id:guid}` (Admin)

### Clinics (`/api/Clinics`)

- `POST /api/Clinics` (AdminOrReceptionist)
- `GET /api/Clinics` (AllStaff)
- `GET /api/Clinics/{id:guid}` (AllStaff)
- `PUT /api/Clinics/{id:guid}` (AdminOrReceptionist)
- `DELETE /api/Clinics/{id:guid}` (AdminOrReceptionist) -> `204`

### Patients (`/api/Patients`)

- `POST /api/Patients` (AdminOrReceptionist)
- `GET /api/Patients` (AllStaff)
- `GET /api/Patients/{id:guid}` (AllStaff)
- `PUT /api/Patients/{id:guid}` (AdminOrReceptionist) -> `204`
- `DELETE /api/Patients/{id:guid}` (AdminOrReceptionist) -> `204`
- `GET /api/Patients/by-phone/{phoneNumber}` (AllStaff)
- `GET /api/Patients/search?name=&phone=` (AllStaff)
- `GET /api/Patients/paged` (AllStaff, Query: `PaginationRequestDto`)
- `GET /api/Patients/filtered-paged` (AllStaff, Query: `PatientFilterRequestDto`)

### Specialties (`/api/Specialties`) (AdminOrReceptionist)

- `POST /api/Specialties`
- `GET /api/Specialties`
- `GET /api/Specialties/{id:guid}`
- `PUT /api/Specialties/{id:guid}` -> `204`
- `DELETE /api/Specialties/{id:guid}` -> `204`

### Doctors (`/api/Doctors`) (AdminOrReceptionist)

- `POST /api/Doctors`
- `GET /api/Doctors`
- `GET /api/Doctors/{id:guid}`
- `PUT /api/Doctors/{id:guid}` -> `204`
- `DELETE /api/Doctors/{id:guid}` -> `204`
- `GET /api/Doctors/paged` (Query: `PaginationRequestDto`)
- `GET /api/Doctors/filtered-paged` (Query: `DoctorFilterRequestDto`)
- `GET /api/Doctors/by-specialty/{specialtyId:guid}`
- `GET /api/Doctors/by-clinic/{clinicId:guid}`

### DoctorSchedules (`/api/DoctorSchedules`) (AdminOrReceptionist)

- `POST /api/DoctorSchedules`
- `GET /api/DoctorSchedules`
- `GET /api/DoctorSchedules/{id:guid}`
- `PUT /api/DoctorSchedules/{id:guid}` -> `204`
- `DELETE /api/DoctorSchedules/{id:guid}` -> `204`
- `GET /api/DoctorSchedules/by-doctor/{doctorId:guid}`
- `GET /api/DoctorSchedules/by-doctor/{doctorId:guid}/day/{dayOfWeek}`

### Appointments (`/api/Appointments`) (AllStaff)

- `GET /api/Appointments` (إن كان المستخدم Doctor يرجع فقط مواعيده)
- `GET /api/Appointments/{id:guid}`
- `GET /api/Appointments/paged` (Query: `PaginationRequestDto`) (Doctor: يفلتر تلقائياً بـDoctorId)
- `GET /api/Appointments/filtered-paged` (Query: `AppointmentFilterRequestDto`) (Doctor: يفرض DoctorId)
- `GET /api/Appointments/by-status?status=Pending|Confirmed|Cancelled|Completed` (Doctor: يفلتر من مواعيده)
- `GET /api/Appointments/by-doctor/{doctorId:guid}` (Doctor: ممنوع إلا على نفسه)
- `GET /api/Appointments/by-date?date=...` (Doctor: يفلتر من مواعيده)
- `GET /api/Appointments/available-slots?doctorId=...&date=...` (Doctor: ممنوع إلا على نفسه)
- `POST /api/Appointments` (AdminOrReceptionist)
- `PUT /api/Appointments/{id:guid}` (AdminOrReceptionist) -> `204`
- `PUT /api/Appointments/{id:guid}/cancel` (AdminOrReceptionist) -> `204`
- `PUT /api/Appointments/{id:guid}/status` (AdminOrReceptionist) -> `204`
- `DELETE /api/Appointments/{id:guid}` (AdminOrReceptionist) -> `204`

### Patient Visits (`/api/patient-visits`) (AllStaff)

- `GET /api/patient-visits/{id:guid}`
- `GET /api/patient-visits/by-patient/{patientId:guid}`
- `GET /api/patient-visits/by-doctor/{doctorId:guid}` (Doctor: ممنوع إلا على نفسه)
- `GET /api/patient-visits/by-clinic/{clinicId:guid}`
- `GET /api/patient-visits/by-date?fromDate=...&toDate=...`
- `GET /api/patient-visits/today` (Doctor: يرجع فقط زياراته اليوم)
- `GET /api/patient-visits/paged` (Query: `PaginationRequestDto`) (Doctor: يحوّله داخلياً إلى `filtered-paged`)
- `GET /api/patient-visits/filtered-paged` (Query: `PatientVisitFilterRequestDto`) (Doctor: يفرض DoctorId)
- `POST /api/patient-visits` (AdminOrDoctor)
- `PUT /api/patient-visits/{id:guid}` (AdminOrDoctor)
- `DELETE /api/patient-visits/{id:guid}` (AdminOrDoctor) -> `200 { message }`

### Dashboard (`/api/Dashboard`) (AllStaff)

- `GET /api/Dashboard/summary` -> `ApiResponseDto<DashboardSummaryResponseDto>`
- `GET /api/Dashboard/today-appointments` -> `ApiResponseDto<List<TodayAppointmentResponseDto>>`
- `GET /api/Dashboard/today-appointments-by-status` -> `ApiResponseDto<List<TodayAppointmentsByStatusResponseDto>>`
- `GET /api/Dashboard/doctor-summary/{doctorId:guid}` -> `ApiResponseDto<DoctorSummaryResponseDto>`
- `GET /api/Dashboard/upcoming-appointments?count=5` -> `ApiResponseDto<List<UpcomingAppointmentResponseDto>>`
- `GET /api/Dashboard/busy-doctors-today?count=5` -> `ApiResponseDto<List<BusyDoctorTodayResponseDto>>`
- `GET /api/Dashboard/daily-performance` -> `ApiResponseDto<DailyPerformanceResponseDto>`
- `GET /api/Dashboard/today-visits` -> `ApiResponseDto<List<TodayPatientVisitResponseDto>>`
- `GET /api/Dashboard/clinics-activity` -> `ApiResponseDto<List<ClinicActivityResponseDto>>`
- `GET /api/Dashboard/doctor-visits/{doctorId:guid}` -> `ApiResponseDto<DoctorVisitsSummaryResponseDto>`
- `GET /api/Dashboard/clinic-visits/{clinicId:guid}` -> `ApiResponseDto<ClinicVisitsSummaryResponseDto>`
- `GET /api/Dashboard/visits-summary` -> `ApiResponseDto<VisitsSummaryResponseDto>`
- `GET /api/Dashboard/appointments-vs-visits` -> `ApiResponseDto<AppointmentsVsVisitsResponseDto>`
- `GET /api/Dashboard/busy-clinics-today?count=5` -> `ApiResponseDto<List<BusyClinicTodayResponseDto>>`
