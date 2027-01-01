-- Run once in the Supabase SQL editor.
-- First create the account: Authentication > Users > Add user > Create new user,
-- with "Auto Confirm User" ticked. Then put that email address here and run this.
select private.bootstrap_super_admin('REPLACE-WITH-THE-ADMIN-EMAIL');
