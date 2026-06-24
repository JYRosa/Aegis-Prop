export const STEPS = {
  ROLE: 1,
  AUTH: 2,
  PROFILE: 3,
};

export const LOGIN_STEPS = {
  ROLE: 1,
  AUTH: 2,
  CREDENTIALS: 3,
};

export const MIN_PASSWORD_LENGTH = 8;

export const INITIAL_PROFILE = {
  email: "",
  password: "",
  confirmPassword: "",
  licenseNumber: "",
  licenseVerified: false,
};

export const INITIAL_AUTH = {
  verified: false,
  method: "",
  name: "",
  birthDate: "",
};

export const INITIAL_CREDENTIALS = {
  email: "",
  password: "",
};
