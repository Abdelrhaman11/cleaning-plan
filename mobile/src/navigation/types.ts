export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: { email?: string } | undefined;
};

export type AppTabParamList = {
  Rooms: undefined;
  ScanHistory: undefined;
  Profile: undefined;
};
