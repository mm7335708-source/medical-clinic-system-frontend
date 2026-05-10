export type SpecialtyResponseDto = {
  id: string;
  name: string;
  description: string;
};

export type SpecialtyUpsertDto = {
  name: string;
  description?: string;
};

export type SpecialtyFormState = SpecialtyUpsertDto;
export type SpecialtyFormErrors = Partial<Record<keyof SpecialtyFormState, string>>;

export const specialtyValidationLimits = {
  name: 100,
  description: 500,
} as const;
