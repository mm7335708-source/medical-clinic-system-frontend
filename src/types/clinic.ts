export type ClinicResponseDto = {
  id: string;
  clinicName: string;
  address: string;
  city: string;
  phoneNumber: string;
  latitude: number;
  longitude: number;
};

export type ClinicUpsertDto = {
  clinicName: string;
  address: string;
  city: string;
  phoneNumber: string;
  latitude: number;
  longitude: number;
};

export type ClinicOwnerDraft = {
  ownerName: string;
  ownerPhoneNumber: string;
};

export type ClinicOwnerDraftMap = Record<string, ClinicOwnerDraft>;

export type ClinicFormState = ClinicUpsertDto & ClinicOwnerDraft;

export type ClinicFormErrors = Partial<Record<keyof ClinicFormState, string>>;

export const clinicValidationLimits = {
  clinicName: 150,
  address: 250,
  city: 100,
  phoneNumber: 20,
  ownerName: 150,
  ownerPhoneNumber: 20,
} as const;
