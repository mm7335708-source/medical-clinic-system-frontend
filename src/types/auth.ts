export type LoginRequestDto = {
  UserNameOrEmail: string;
  Password: string;
};

export type LoginResponseDto = {
  AccessToken: string;
  RefreshToken: string;
  ExpiresAt?: string;
};

export type LogoutRequestDto = {
  RefreshToken: string;
};

export type RefreshTokenRequestDto = {
  RefreshToken: string;
};
