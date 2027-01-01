export type Registration = { full_name: string; email: string; phone: string; country: string; time_zone: string; password: string; agree: boolean };
export type FieldErrors = Partial<Record<keyof Registration, string>>;

export const isEmail = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
export const isPhone = (v: string) => /^\+?[0-9 ()-]{6,25}$/.test(v);

export function validateRegistration(r: Registration): FieldErrors {
  const e: FieldErrors = {};
  if (r.full_name.trim().length < 2) e.full_name = 'Please enter your full name.';
  else if (r.full_name.length > 120) e.full_name = 'Please use a shorter form of your name.';
  if (!isEmail(r.email)) e.email = 'Please enter a full email address, like name@example.com.';
  if (r.phone && !isPhone(r.phone)) e.phone = 'Please use numbers only, for example +234 800 000 0000.';
  if (!r.country) e.country = 'Please choose your country.';
  if (!r.time_zone) e.time_zone = 'Please choose your time zone.';
  if (r.password.length < 8) e.password = 'Your password needs at least 8 characters.';
  if (!r.agree) e.agree = 'Please read and agree to the guidelines to continue.';
  return e;
}
