-- Starting content. All of it can be edited by an administrator in the app.
-- The religious wording is a draft for the Foundation to review: registration
-- cannot open until an administrator confirms that review in Challenge settings.

insert into public.challenges (edition, title, is_current, contact_email)
values (1, '100 Days Prayer Consistency Challenge', true, 'alwaseemfoundation2020@gmail.com');

insert into public.commitment_types (name, description, requires_label, sort_order) values
('Tahajjud', 'Voluntary prayer offered at night after sleeping, before the time of Fajr begins. Even two rak''ahs, kept regularly, is a complete commitment.', false, 10),
('Qiyam al-Layl', 'Voluntary night prayer offered at any time between Isha and Fajr, whether or not you have slept first. A good choice if waking before Fajr is difficult for you.', false, 20),
('Salat al-Duha', 'Voluntary morning prayer, offered once the sun has fully risen and before it reaches its highest point. It fits well into a working or school day.', false, 30),
('Additional voluntary prayers', 'Extra voluntary prayers alongside your five daily prayers, such as the regular Sunnah prayers offered before or after them.', false, 40),
('Another personal commitment', 'A different voluntary prayer you would like to keep. Describe it in a few words and the Foundation will confirm it before you begin.', true, 50);

insert into public.notification_templates (kind, label, description, subject, body, sort_order) values
('registration_received', 'Registration received', 'Sent when an applicant verifies their email address.', 'Your application has been received',
 'Assalamu alaikum {{name}},

Your application has been received. Your participation is awaiting approval from Al Waseem Foundation.

We will email you as soon as it has been reviewed.', 10),
('application_approved', 'Application approved', 'Sent when an administrator approves an application.', 'You have been approved for the challenge',
 'Assalamu alaikum {{name}},

Your place in the {{challenge}} is confirmed. Please sign in and choose the one voluntary prayer you will keep for the 100 days.

May Allah make it easy for you.', 20),
('application_declined', 'Application not accepted', 'Sent when an administrator declines an application.', 'About your application',
 'Assalamu alaikum {{name}},

Thank you for applying to join the {{challenge}}. We are not able to offer you a place in this edition, and we hope you will apply again for a future one.

May Allah accept your intention and keep you steadfast.', 30),
('challenge_starting', 'Challenge starts tomorrow', 'Sent the day before day 1.', 'The challenge begins tomorrow',
 'Assalamu alaikum {{name}},

Day 1 of the {{challenge}} is tomorrow. If you have not yet chosen your prayer commitment, please sign in and choose it today.

Begin with what you can sustain.', 40),
('daily_reminder', 'Daily reminder', 'Sent at the hour each participant chooses, only if today is not yet recorded.', 'Day {{day}}: a gentle reminder',
 'Assalamu alaikum {{name}},

Today is day {{day}} of your journey. When you have completed your prayer commitment, take a moment to record it.', 50),
('completion_confirmation', 'Daily completion confirmation', 'Sent only to participants who ask for it.', 'Day {{day}} recorded',
 'Assalamu alaikum {{name}},

Day {{day}} has been recorded. May Allah accept it from you.', 60),
('milestone_7', 'Day 7 milestone', 'Sent on day 7.', 'Day 7: one week', 'Assalamu alaikum {{name}},

You have reached day 7 of the challenge. Whatever the week has looked like, today is a good day to continue.', 70),
('milestone_14', 'Day 14 milestone', 'Sent on day 14.', 'Day 14: two weeks', 'Assalamu alaikum {{name}},

You have reached day 14. Small acts, kept regularly, are how a habit takes root.', 80),
('milestone_30', 'Day 30 milestone', 'Sent on day 30.', 'Day 30', 'Assalamu alaikum {{name}},

You have reached day 30. If some days were missed, simply carry on from today.', 90),
('milestone_50', 'Day 50 milestone', 'Sent on day 50.', 'Day 50: halfway', 'Assalamu alaikum {{name}},

You are halfway through the 100 days. May Allah grant you steadfastness in the second half.', 100),
('milestone_75', 'Day 75 milestone', 'Sent on day 75.', 'Day 75', 'Assalamu alaikum {{name}},

You have reached day 75. Twenty-five days remain. Keep to the pace that has carried you here.', 110),
('challenge_completed', 'The 100 days are complete', 'Sent the morning after day 100.', 'The 100 days are complete', 'Assalamu alaikum {{name}},

The 100 days have come to an end. Your personal journey remains available whenever you would like to look back on it.

We hope the prayer you chose stays with you long after today. May Allah accept it from you.', 120),
('announcement', 'Announcements', 'Used when you publish an announcement and choose to email it.', '{{title}}', 'Assalamu alaikum {{name}},

{{text}}', 130),
('certificate_issued', 'Certificate issued', 'Sent when a certificate is issued.', 'Your certificate is ready', 'Assalamu alaikum {{name}},

Your certificate for the {{challenge}} is ready. Sign in to view, print or save it.', 140);
