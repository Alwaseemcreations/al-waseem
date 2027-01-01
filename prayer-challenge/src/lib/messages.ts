// Turns the short codes raised by the database into plain sentences.
const messages: Record<string, string> = {
  not_authorised: 'You do not have permission to do that.',
  not_found: 'We could not find that record. Please refresh the page and try again.',
  not_approved: 'Your participation has not been approved yet.',
  guidelines_required: 'Please agree to the challenge guidelines to continue.',
  email_not_verified: 'Please verify your email address first.',
  registration_closed: 'Registration for this edition is closed.',
  already_applied: 'You have already applied for this edition.',
  commitment_unavailable: 'That option is no longer available. Please choose another.',
  commitment_fixed: 'The challenge has begun, so please ask the Foundation to change this one.',
  prayer_required: 'Please choose at least one prayer.',
  last_commitment: 'This is your only prayer. Add another before asking to stop it, or ask to change it.',
  commitment_required: 'That prayer is not confirmed on your list yet.',
  same_commitment: 'That prayer is already on your list.',
  label_required: 'Please describe the prayer you would like to keep.',
  reason_required: 'Please give a short reason.',
  request_pending: 'You already have a request waiting for review.',
  future_date: 'That day has not arrived yet.',
  outside_challenge: 'That date is outside the 100 days.',
  day_closed: 'That day has closed. You can ask for a correction on the Journey page.',
  already_recorded: 'That is already recorded.',
  undo_expired: 'The time to undo has passed. You can ask for a correction on the Journey page.',
  correction_closed: 'That day is too far back to correct.',
  nothing_to_correct: 'That day is already recorded that way.',
  capacity_reached: 'Every place is filled, so no one else can be approved. Nothing was changed.',
  challenge_closed: 'This edition is not open. Check its status in Challenge settings.',
  already_reviewed: 'Someone has already dealt with this one. Refresh the page to see the latest.',
  already_approved: 'That person is already an approved participant.',
  account_not_found: 'No verified account uses that email address. Ask them to register first.',
  last_super_admin: 'There must always be at least one super administrator.',
  settings_incomplete: 'Before opening registration, set the start date, completion requirement and contact email, and confirm the content review.',
  start_date_in_past: 'The start date must be today or later.',
  challenge_started: 'The start date and completion requirement cannot change once the challenge has begun.',
  challenge_has_applicants: 'People have already applied, so this edition cannot go back to draft.',
  capacity_below_approved: 'More people than that are already approved.',
  challenge_not_finished: 'Certificates can be issued once every participant has finished day 100.',
  invalid_time_zone: 'Please choose a time zone from the list.',
};

export function explain(error: { message?: string; code?: string } | null | undefined): string {
  const code = error?.message?.trim() ?? '';
  if (messages[code]) return messages[code];
  if (error?.code === '42501') return messages.not_authorised;
  if (error?.code === '23514' || error?.code === '22P02') return 'One of the values is not valid. Please check the form.';
  if (error?.code === '23505') return 'That already exists.';
  return 'Something went wrong and nothing was saved. Please try again.';
}

/** Supabase Auth errors, for sign-in and registration forms. */
export function explainAuth(error: { code?: string; message?: string; status?: number }): string {
  switch (error.code) {
    case 'invalid_credentials': return 'That email and password do not match. Please try again.';
    case 'email_not_confirmed': return 'Please confirm your email address first. Check your inbox for our message.';
    case 'weak_password': return 'Please choose a longer password, with at least 8 characters.';
    case 'same_password': return 'Please choose a password you have not used here before.';
    case 'email_address_invalid': return 'Please check your email address.';
    case 'otp_expired': return 'This link has expired or has already been used.';
    case 'mfa_verification_failed': return 'That code is not correct. Please try the newest code in your app.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit': return 'Too many attempts. Please wait a few minutes and try again.';
  }
  if (!error.status) return 'We could not reach the server. Check your connection and try again.';
  return 'Something went wrong. Please try again.';
}
